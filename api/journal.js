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
module.exports = async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  try {
    const db=connection(); await dbReady(db);
    if(req.method==="GET") {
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
