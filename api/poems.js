const { neon } = require("@neondatabase/serverless");
const { hasSession, sameOrigin } = require("../lib/auth");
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
      const manage=req.query && req.query.manage==="1";
      if(manage && !hasSession(req)) return res.status(401).json({error:"Please sign in again."});
      const rows=await db`SELECT id,slug,title,content,created_at AS "createdAt",updated_at AS "updatedAt"
        FROM published_poems ORDER BY created_at DESC`;
      return res.status(200).json({poems:rows});
    }
    if(!["POST","PUT","DELETE"].includes(req.method)) return res.status(405).json({error:"Method not allowed."});
    if(!sameOrigin(req)) return res.status(403).json({error:"Request origin could not be verified."});
    if(!hasSession(req)) return res.status(401).json({error:"Please sign in to publish."});
    if(req.method==="POST") {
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
