const { handleUpload } = require("@vercel/blob/client");
const { hasSession, sameOrigin } = require("../lib/auth");
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST")return res.status(405).json({error:"Method not allowed."});
 if(!sameOrigin(req)||!hasSession(req))return res.status(401).json({error:"Please sign in to upload images."});
 try{
  const jsonResponse=await handleUpload({
   body:req.body,request:req,
   onBeforeGenerateToken:async(pathname)=>{
    const path=String(pathname).toLowerCase();
    if(path.startsWith("julietwrites-audio/")||path.startsWith("julietwrites-journal-audio/")){
      if(!/\.(mp3|m4a|wav|ogg|webm|aac)$/i.test(path))throw new Error("Choose an MP3, M4A, WAV, OGG, WebM or AAC file.");
      return {allowedContentTypes:["audio/mpeg","audio/mp4","audio/aac","audio/wav","audio/x-wav","audio/ogg","audio/webm","audio/x-m4a"],maximumSizeInBytes:25*1024*1024,addRandomSuffix:true};
    }
    if(!path.startsWith("julietwrites/")||!/\.(png|jpe?g|webp|gif)$/i.test(path))throw new Error("Only supported Juliet Writes media files are allowed.");
    return {allowedContentTypes:["image/jpeg","image/png","image/webp","image/gif"],maximumSizeInBytes:8*1024*1024,addRandomSuffix:true};
   },
   onUploadCompleted:async()=>{}
  });
  return res.status(200).json(jsonResponse);
 }catch(e){console.error("media upload",e);return res.status(400).json({error:e.message||"Upload failed."});}
};
