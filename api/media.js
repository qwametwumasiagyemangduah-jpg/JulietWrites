const { list, del } = require("@vercel/blob");
const { hasSession, sameOrigin } = require("../lib/auth");
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(!hasSession(req))return res.status(401).json({error:"Please sign in."});
 try{
  if(req.method==="GET"){const result=await list({limit:100});return res.status(200).json({blobs:result.blobs.map(b=>({url:b.url,pathname:b.pathname,size:b.size,uploadedAt:b.uploadedAt}))});}
  if(req.method==="DELETE"){
   if(!sameOrigin(req))return res.status(403).json({error:"Request origin could not be verified."});
   const url=req.body&&req.body.url;if(typeof url!=="string")return res.status(400).json({error:"Select a valid media item."});\n   let host;try{host=new URL(url).hostname}catch(_){return res.status(400).json({error:"Select a valid media item."})}\n   if(!host.endsWith(".public.blob.vercel-storage.com"))return res.status(400).json({error:"Only JulietWrites media files can be deleted here."});
   await del(url);return res.status(200).json({ok:true});
  }
  return res.status(405).json({error:"Method not allowed."});
 }catch(e){console.error("media API",e);return res.status(500).json({error:"Media library is temporarily unavailable."});}
};
