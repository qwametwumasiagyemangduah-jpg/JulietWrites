const { neon } = require("@neondatabase/serverless");
const { hasSession, sameOrigin } = require("../lib/auth");
const { del } = require("@vercel/blob");
const connection = () => {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;
  if (!url) throw new Error("The publishing database is not configured.");
  return neon(url);
};
const seedPoems = require("../data/poems.json");
const seedJournal = require("../data/journal.json");
let schemaReady;
async function dbReady(db) {
  if (!schemaReady) schemaReady = (async () => {
    await db`CREATE TABLE IF NOT EXISTS published_poems (
      id TEXT PRIMARY KEY, slug TEXT NOT NULL, title VARCHAR(120) NOT NULL,
      content TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ
    )`;
    await db`CREATE TABLE IF NOT EXISTS poem_audio (id TEXT PRIMARY KEY, poem_id TEXT NOT NULL UNIQUE, blob_url TEXT NOT NULL, pathname TEXT NOT NULL, content_type VARCHAR(100) NOT NULL, size BIGINT NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await db`CREATE TABLE IF NOT EXISTS journal_entries (
      id TEXT PRIMARY KEY, title VARCHAR(140) NOT NULL, content TEXT NOT NULL,
      category VARCHAR(50) NOT NULL DEFAULT 'Reflections',
      created_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ
    )`;
    for (const p of seedPoems) await db`INSERT INTO published_poems (id,slug,title,content,created_at)
      VALUES (${p.id},${p.slug || p.id},${p.title},${p.content},${p.createdAt})
      ON CONFLICT (id) DO NOTHING`;
    for (const j of seedJournal) await db`INSERT INTO journal_entries (id,title,content,category,created_at)
      VALUES (${j.id},${j.title},${j.content},${j.category || "Reflections"},${j.createdAt})
      ON CONFLICT (id) DO NOTHING`;
  })().catch(error => { schemaReady = null; throw error; });
  return schemaReady;
}
function clean(value,max) { return typeof value === "string" ? value.trim().slice(0,max) : ""; }

const crypto = require("crypto");
function slugify(value) {
  return String(value || "").normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"")
    .toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "poem";
}
module.exports = async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  try {
    const db=connection(); await dbReady(db);
    if(req.method==="GET") {
      if(req.query && req.query.audioManage==="1") {
        if(!hasSession(req)) return res.status(401).json({error:"Please sign in again."});
        const audios=await db`SELECT a.id,a.poem_id AS "poemId",a.blob_url AS url,a.pathname,a.content_type AS "contentType",a.size,a.created_at AS "createdAt",p.title AS "poemTitle" FROM poem_audio a LEFT JOIN published_poems p ON p.id=a.poem_id ORDER BY a.created_at DESC`;
        return res.status(200).json({audios});
      }
      if(req.query && req.query.audioFor) {
        const poemId=clean(req.query.audioFor,80);
        const audio=await db`SELECT a.id,a.poem_id AS "poemId",a.blob_url AS url,a.content_type AS "contentType",a.size FROM poem_audio a INNER JOIN published_poems p ON p.id=a.poem_id WHERE a.poem_id=${poemId} LIMIT 1`;
        return res.status(200).json({audio:audio[0]||null});
      }
      const manage=req.query && req.query.manage==="1";
      if(manage && !hasSession(req)) return res.status(401).json({error:"Please sign in again."});
      const rows=await db`SELECT id,slug,title,content,created_at AS "createdAt",updated_at AS "updatedAt" FROM published_poems ORDER BY created_at DESC`;
      return res.status(200).json({poems:rows});
    }
    if(!["POST","PUT","DELETE"].includes(req.method)) return res.status(405).json({error:"Method not allowed."});
    if(!sameOrigin(req)) return res.status(403).json({error:"Request origin could not be verified."});
    if(!hasSession(req)) return res.status(401).json({error:"Please sign in to publish."});
    if(req.method==="POST") {
      if(req.body && req.body.type==="audio") {
        const poemId=clean(req.body.poemId,80),url=clean(req.body.url,2000),pathname=clean(req.body.pathname,500),contentType=clean(req.body.contentType,100),size=Number(req.body.size);
        let validBlob=false;try{const parsed=new URL(url);validBlob=parsed.protocol==="https:"&&parsed.hostname.endsWith(".public.blob.vercel-storage.com")}catch(_){}
        const allowed=["audio/mpeg","audio/mp4","audio/aac","audio/wav","audio/x-wav","audio/ogg","audio/webm","audio/x-m4a"];
        if(!poemId||!validBlob||!pathname.startsWith("julietwrites-audio/"))return res.status(400).json({error:"Upload a valid Juliet Writes audio file first."});
        if(!allowed.includes(contentType))return res.status(400).json({error:"Use an MP3, M4A, WAV, OGG or WebM recording."});
        if(!Number.isFinite(size)||size<1||size>25*1024*1024)return res.status(400).json({error:"Audio files must be 25 MB or smaller."});
        const poem=await db`SELECT id FROM published_poems WHERE id=${poemId} LIMIT 1`;
        if(!poem.length)return res.status(404).json({error:"That published poem could not be found."});
        const previous=await db`SELECT blob_url FROM poem_audio WHERE poem_id=${poemId} LIMIT 1`;
        const audio=await db`INSERT INTO poem_audio(id,poem_id,blob_url,pathname,content_type,size,created_at) VALUES(${crypto.randomUUID()},${poemId},${url},${pathname},${contentType},${size},NOW()) ON CONFLICT(poem_id) DO UPDATE SET blob_url=EXCLUDED.blob_url,pathname=EXCLUDED.pathname,content_type=EXCLUDED.content_type,size=EXCLUDED.size,created_at=NOW() RETURNING id,poem_id AS "poemId",blob_url AS url,pathname,content_type AS "contentType",size,created_at AS "createdAt"`;
        if(previous.length&&previous[0].blob_url!==url){try{await del(previous[0].blob_url)}catch(e){console.error("old audio cleanup",e)}}
        return res.status(200).json({ok:true,audio:audio[0]});
      }
      const title=clean(req.body && req.body.title,120), content=clean(req.body && req.body.content,20000);
      if(!title||!content) return res.status(400).json({error:"Add both a title and the poem before publishing."});
      const id=crypto.randomUUID(), createdAt=new Date().toISOString();
      const slug=slugify(title)+"-"+createdAt.slice(0,10).replace(/-/g,"")+"-"+id.slice(0,6);
      await db`INSERT INTO published_poems (id,slug,title,content,created_at)
        VALUES (${id},${slug},${title},${content},${createdAt})`;
      return res.status(201).json({ok:true,poem:{id,slug,title,content,createdAt}});
    }
    const id=clean(req.body && req.body.id,80);
    if(req.method==="DELETE") {
      if(req.body && req.body.type==="audio") {
        const removedAudio=await db`DELETE FROM poem_audio WHERE id=${id} RETURNING blob_url`;
        if(!removedAudio.length)return res.status(404).json({error:"That audio reading could not be found."});
        try{await del(removedAudio[0].blob_url)}catch(e){console.error("audio blob cleanup",e)}
        return res.status(200).json({ok:true});
      }
      const removed=await db`DELETE FROM published_poems WHERE id=${id} RETURNING id`;
      if(!removed.length) return res.status(404).json({error:"That poem could not be found."});
      return res.status(200).json({ok:true});
    }
    const title=clean(req.body && req.body.title,120), content=clean(req.body && req.body.content,20000);
    if(!title||!content) return res.status(400).json({error:"Add both a title and the poem before saving."});
    const updated=await db`UPDATE published_poems SET title=${title},content=${content},updated_at=NOW()
      WHERE id=${id} RETURNING id,slug,title,content,created_at AS "createdAt",updated_at AS "updatedAt"`;
    if(!updated.length) return res.status(404).json({error:"That poem could not be found."});
    return res.status(200).json({ok:true,poem:updated[0]});
  } catch(error) {
    console.error("JulietWrites poems database API:",error);
    return res.status(500).json({error:"The poetry service is temporarily unavailable. Please try again shortly."});
  }
};
