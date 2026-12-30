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
    await db`CREATE TABLE IF NOT EXISTS journal_audio (id TEXT PRIMARY KEY, journal_id TEXT NOT NULL UNIQUE, blob_url TEXT NOT NULL, pathname TEXT NOT NULL, content_type VARCHAR(100) NOT NULL, size BIGINT NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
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
module.exports = async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  try {
    const db=connection(); await dbReady(db);
    if(req.method==="GET") {
      if(req.query && req.query.audioManage==="1") {
        if(!hasSession(req)) return res.status(401).json({error:"Please sign in again."});
        const audios=await db`SELECT a.id,a.journal_id AS "journalId",a.blob_url AS url,a.pathname,a.content_type AS "contentType",a.size,a.created_at AS "createdAt",j.title AS "journalTitle" FROM journal_audio a LEFT JOIN journal_entries j ON j.id=a.journal_id ORDER BY a.created_at DESC`;
        return res.status(200).json({audios});
      }
      if(req.query && req.query.audioFor) {
        const journalId=clean(req.query.audioFor,80);
        const audio=await db`SELECT a.id,a.journal_id AS "journalId",a.blob_url AS url,a.content_type AS "contentType",a.size FROM journal_audio a INNER JOIN journal_entries j ON j.id=a.journal_id WHERE a.journal_id=${journalId} LIMIT 1`;
        return res.status(200).json({audio:audio[0]||null});
      }
      const manage=req.query && req.query.manage==="1";
      if(manage && !hasSession(req)) return res.status(401).json({error:"Please sign in again."});
      const rows=await db`SELECT id,title,content,category,created_at AS "createdAt",updated_at AS "updatedAt"
        FROM journal_entries ORDER BY created_at DESC`;
      return res.status(200).json({entries:rows});
    }
    if(!["POST","PUT","DELETE"].includes(req.method)) return res.status(405).json({error:"Method not allowed."});
    if(!sameOrigin(req)) return res.status(403).json({error:"Request origin could not be verified."});
    if(!hasSession(req)) return res.status(401).json({error:"Please sign in to publish."});
    if(req.method==="POST") {
      if(req.body && req.body.type==="audio") {
        const journalId=clean(req.body.journalId,80),url=clean(req.body.url,2000),pathname=clean(req.body.pathname,500),contentType=clean(req.body.contentType,100),size=Number(req.body.size);
        let validBlob=false;try{const parsed=new URL(url);validBlob=parsed.protocol==="https:"&&parsed.hostname.endsWith(".public.blob.vercel-storage.com")}catch(_){}
        const allowed=["audio/mpeg","audio/mp4","audio/aac","audio/wav","audio/x-wav","audio/ogg","audio/webm","audio/x-m4a"];
        if(!journalId||!validBlob||!pathname.startsWith("julietwrites-journal-audio/"))return res.status(400).json({error:"Upload a valid Juliet Writes journal audio file first."});
        if(!allowed.includes(contentType))return res.status(400).json({error:"Use an MP3, M4A, WAV, OGG or WebM recording."});
        if(!Number.isFinite(size)||size<1||size>25*1024*1024)return res.status(400).json({error:"Audio files must be 25 MB or smaller."});
        const entry=await db`SELECT id FROM journal_entries WHERE id=${journalId} LIMIT 1`;
        if(!entry.length)return res.status(404).json({error:"That journal entry could not be found."});
        const previous=await db`SELECT blob_url FROM journal_audio WHERE journal_id=${journalId} LIMIT 1`;
        const audio=await db`INSERT INTO journal_audio(id,journal_id,blob_url,pathname,content_type,size,created_at) VALUES(${crypto.randomUUID()},${journalId},${url},${pathname},${contentType},${size},NOW()) ON CONFLICT(journal_id) DO UPDATE SET blob_url=EXCLUDED.blob_url,pathname=EXCLUDED.pathname,content_type=EXCLUDED.content_type,size=EXCLUDED.size,created_at=NOW() RETURNING id,journal_id AS "journalId",blob_url AS url,pathname,content_type AS "contentType",size,created_at AS "createdAt"`;
        if(previous.length&&previous[0].blob_url!==url){try{await del(previous[0].blob_url)}catch(e){console.error("old journal audio cleanup",e)}}
        return res.status(200).json({ok:true,audio:audio[0]});
      }
      const title=clean(req.body && req.body.title,140), content=clean(req.body && req.body.content,30000);
      const category=clean(req.body && req.body.category,50)||"Reflections";
      if(!title||!content) return res.status(400).json({error:"Add both a title and your journal entry."});
      const id=crypto.randomUUID(),createdAt=new Date().toISOString();
      await db`INSERT INTO journal_entries (id,title,content,category,created_at)
        VALUES (${id},${title},${content},${category},${createdAt})`;
      return res.status(201).json({ok:true,entry:{id,title,content,category,createdAt}});
    }
    const id=clean(req.body && req.body.id,80);
    if(req.method==="DELETE") {
      if(req.body && req.body.type==="audio") {
        const removedAudio=await db`DELETE FROM journal_audio WHERE id=${id} RETURNING blob_url`;
        if(!removedAudio.length)return res.status(404).json({error:"That journal audio reading could not be found."});
        try{await del(removedAudio[0].blob_url)}catch(e){console.error("journal audio blob cleanup",e)}
        return res.status(200).json({ok:true});
      }
      const attachedAudio=await db`DELETE FROM journal_audio WHERE journal_id=${id} RETURNING blob_url`;
      for(const audio of attachedAudio){try{await del(audio.blob_url)}catch(e){console.error("journal audio cleanup",e)}}
      const removed=await db`DELETE FROM journal_entries WHERE id=${id} RETURNING id`;
      if(!removed.length) return res.status(404).json({error:"That journal entry could not be found."});
      return res.status(200).json({ok:true});
    }
    const title=clean(req.body && req.body.title,140),content=clean(req.body && req.body.content,30000);
    const category=clean(req.body && req.body.category,50)||"Reflections";
    if(!title||!content) return res.status(400).json({error:"Add both a title and your journal entry."});
    const updated=await db`UPDATE journal_entries SET title=${title},content=${content},category=${category},updated_at=NOW()
      WHERE id=${id} RETURNING id,title,content,category,created_at AS "createdAt",updated_at AS "updatedAt"`;
    if(!updated.length) return res.status(404).json({error:"That journal entry could not be found."});
    return res.status(200).json({ok:true,entry:updated[0]});
  } catch(error) {
    console.error("JulietWrites journal database API:",error);
    return res.status(500).json({error:"The journal service is temporarily unavailable. Please try again shortly."});
  }
};
