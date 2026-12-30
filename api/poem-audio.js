const { neon } = require("@neondatabase/serverless");
const { del } = require("@vercel/blob");
const { hasSession, sameOrigin } = require("../lib/auth");
const connection=()=>neon(process.env.DATABASE_URL||process.env.POSTGRES_URL||process.env.POSTGRES_URL_NON_POOLING);
let ready;
async function ensure(db){
 if(!ready)ready=(async()=>{
  await db`CREATE TABLE IF NOT EXISTS poem_audio (
   id TEXT PRIMARY KEY, poem_id TEXT NOT NULL UNIQUE, blob_url TEXT NOT NULL,
   pathname TEXT NOT NULL, content_type VARCHAR(100) NOT NULL,
   size BIGINT NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
 })().catch(e=>{ready=null;throw e});
 return ready;
}
const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
function ownedBlob(url){try{const u=new URL(url);return u.protocol==="https:"&&u.hostname.endsWith(".public.blob.vercel-storage.com")}catch(_){return false}}
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 try{
  const db=connection();await ensure(db);
  if(req.method==="GET"){
   if(req.query&&req.query.manage==="1"){
    if(!hasSession(req))return res.status(401).json({error:"Please sign in again."});
    const rows=await db`SELECT a.id,a.poem_id AS "poemId",a.blob_url AS url,a.pathname,a.content_type AS "contentType",a.size,a.created_at AS "createdAt",p.title AS "poemTitle"
     FROM poem_audio a LEFT JOIN published_poems p ON p.id=a.poem_id ORDER BY a.created_at DESC`;
    return res.status(200).json({audios:rows});
   }
   const poemId=clean(req.query&&req.query.poemId,80);
   if(!poemId)return res.status(400).json({error:"A poem was not specified."});
   const rows=await db`SELECT a.id,a.poem_id AS "poemId",a.blob_url AS url,a.content_type AS "contentType",a.size
    FROM poem_audio a INNER JOIN published_poems p ON p.id=a.poem_id WHERE a.poem_id=${poemId} LIMIT 1`;
   return res.status(200).json({audio:rows[0]||null});
  }
  if(!["POST","DELETE"].includes(req.method))return res.status(405).json({error:"Method not allowed."});
  if(!sameOrigin(req))return res.status(403).json({error:"Request origin could not be verified."});
  if(!hasSession(req))return res.status(401).json({error:"Please sign in to manage audio readings."});
  if(req.method==="POST"){
   const poemId=clean(req.body&&req.body.poemId,80),url=clean(req.body&&req.body.url,2000);
   const pathname=clean(req.body&&req.body.pathname,500),contentType=clean(req.body&&req.body.contentType,100);
   const size=Number(req.body&&req.body.size);
   if(!poemId||!url||!pathname||!ownedBlob(url)||!pathname.startsWith("julietwrites-audio/"))
    return res.status(400).json({error:"Upload a valid Juliet Writes audio file first."});
   if(!/^audio\/(mpeg|mp4|aac|wav|x-wav|ogg|webm|x-m4a)$/i.test(contentType))
    return res.status(400).json({error:"Use an MP3, M4A, WAV, OGG or WebM audio recording."});
   if(!Number.isFinite(size)||size<1||size>25*1024*1024)return res.status(400).json({error:"Audio files must be 25 MB or smaller."});
   const poems=await db`SELECT id FROM published_poems WHERE id=${poemId} LIMIT 1`;
   if(!poems.length)return res.status(404).json({error:"That published poem could not be found."});
   const existing=await db`SELECT blob_url FROM poem_audio WHERE poem_id=${poemId} LIMIT 1`;
   const id=crypto.randomUUID();
   const rows=await db`INSERT INTO poem_audio(id,poem_id,blob_url,pathname,content_type,size,created_at)
    VALUES(${id},${poemId},${url},${pathname},${contentType},${size},NOW())
    ON CONFLICT(poem_id) DO UPDATE SET blob_url=EXCLUDED.blob_url,pathname=EXCLUDED.pathname,
    content_type=EXCLUDED.content_type,size=EXCLUDED.size,created_at=NOW()
    RETURNING id,poem_id AS "poemId",blob_url AS url,pathname,content_type AS "contentType",size,created_at AS "createdAt"`;
   if(existing.length&&existing[0].blob_url!==url&&ownedBlob(existing[0].blob_url)){try{await del(existing[0].blob_url)}catch(e){console.error("old poem audio cleanup",e)}}
   return res.status(200).json({ok:true,audio:rows[0]});
  }
  const id=clean(req.body&&req.body.id,80);
  if(!id)return res.status(400).json({error:"Select an audio reading to remove."});
  const rows=await db`DELETE FROM poem_audio WHERE id=${id} RETURNING blob_url AS url`;
  if(!rows.length)return res.status(404).json({error:"That audio reading could not be found."});
  if(ownedBlob(rows[0].url)){try{await del(rows[0].url)}catch(e){console.error("poem audio blob cleanup",e)}}
  return res.status(200).json({ok:true});
 }catch(e){console.error("poem audio API",e);return res.status(500).json({error:"Audio readings are temporarily unavailable. Please try again."})}
};
const crypto=require("crypto");
