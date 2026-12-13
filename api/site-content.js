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
  if(req.method==="GET"){
   const rows=await sql`SELECT content,updated_at AS "updatedAt" FROM site_content WHERE id=1`;
   const defaults={
    homeTitle:"JulietWrites — Every feeling deserves a place in words",
    siteDescription:"Original faith-based poetry rooted in Christian faith, exploring purpose, hope, grace, love and life. Every feeling deserves a place in words.",
    homeHeadline:"Some things are\\nbetter written.",
    homeCopy:"Faith-based poetry rooted in Christian faith, exploring purpose, hope, grace, love and life. Every feeling deserves a place in words.",
    introHeading:"Every feeling deserves\\na place in words.",
    introCopy:"Welcome to JulietWrites—a quiet corner for poems, reflections, and everything in between. Come as you are. Stay for a line that feels like it was written for you.",
    aboutHeadline:"Meet\\nJuliet.",
    aboutCopy:"Juliet Asamoah is the poet and writer behind JulietWrites, a home for her original faith-based poetry and reflections, shaped by Christian faith and themes of purpose, hope, grace, love, and life.",
    aboutStoryHeading:"A voice still\\nbecoming.",
    aboutStory1:"JulietWrites is a dedicated space for faith-based poetry and reflections. Through her writing, Juliet explores faith, purpose, hope, grace, love, and the everyday experience of walking with God.",
    aboutStory2:"This page will grow with Juliet's story, inspirations, and the faith that shapes her writing.",
    poetryHeadline:"Poetry, in all\\nits forms.",
    poetryCopy:"Faith-based poems on purpose, hope, grace, love and the everyday experience of walking with God. This is a collection still growing.",
    journalHeadline:"Thoughts beyond\\nthe poem.",
    journalCopy:"Fragments, reflections, observations, and little things worth holding onto. A journal for words that don't need to become poetry.",
    instagram:"https://www.instagram.com/juliet.writes0/",
    tiktok:"https://www.tiktok.com/@juliet.writes0",
    writerPhoto:"/IMG-20261118-WA0045.jpg",
    aboutPhoto1:"/Screenshot_20261118-121648.png",
    aboutPhoto2:"/IMG-20261119-WA0006.jpg",
    aboutPhoto3:"/Screenshot_20261118-121706.png",
    featuredPoemSlug:"ray-of-purpose-2026-11-18"
   };
   return res.status(200).json({content:{...defaults,...(rows[0]?.content||{})},updatedAt:rows[0]?.updatedAt||null});
  }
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
