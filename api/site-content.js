const { neon } = require("@neondatabase/serverless");
const { hasSession, sameOrigin } = require("../lib/auth");
const db=()=>neon(process.env.DATABASE_URL||process.env.POSTGRES_URL||process.env.POSTGRES_URL_NON_POOLING);
let ready;
async function ensure(sql){
 if(!ready) ready=(async()=>{await sql`CREATE TABLE IF NOT EXISTS site_content (id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id=1), content JSONB NOT NULL DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;})().catch(e=>{ready=null;throw e});
 return ready;
}
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 try{
  const sql=db(); await ensure(sql);
  if(req.method==="GET"){const rows=await sql`SELECT content,updated_at AS "updatedAt" FROM site_content WHERE id=1`;return res.status(200).json({content:rows[0]?.content||{},updatedAt:rows[0]?.updatedAt||null});}
  if(req.method!=="PUT")return res.status(405).json({error:"Method not allowed."});
  if(!sameOrigin(req))return res.status(403).json({error:"Request origin could not be verified."});
  if(!hasSession(req))return res.status(401).json({error:"Please sign in."});
  const content=req.body&&req.body.content;
  if(!content||typeof content!=="object"||Array.isArray(content))return res.status(400).json({error:"Invalid website settings."});
  const safe={};
  for(const key of ["homeTitle","siteDescription","homeHeadline","poetryHeadline","poetryCopy","journalHeadline","journalCopy","homeCopy","introHeading","introCopy","aboutHeadline","aboutCopy","aboutStoryHeading","aboutStory1","aboutStory2","instagram","tiktok","writerPhoto","aboutPhoto1","aboutPhoto2","aboutPhoto3","featuredPoemSlug"]){
   if(typeof content[key]==="string")safe[key]=content[key].trim().slice(0,3000);
  }
  const rows=await sql`INSERT INTO site_content(id,content,updated_at) VALUES(1,${JSON.stringify(safe)}::jsonb,NOW()) ON CONFLICT(id) DO UPDATE SET content=EXCLUDED.content,updated_at=NOW() RETURNING content,updated_at AS "updatedAt"`;
  return res.status(200).json({ok:true,content:rows[0].content,updatedAt:rows[0].updatedAt});
 }catch(e){console.error("site content API",e);return res.status(500).json({error:"Website settings are temporarily unavailable."});}
};
