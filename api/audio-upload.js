const { handleUpload } = require("@vercel/blob/client");
const { hasSession, sameOrigin } = require("../lib/auth");
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST")return res.status(405).json({error:"Method not allowed."});
 if(!sameOrigin(req))return res.status(403).json({error:"Request origin could not be verified."});
 if(!hasSession(req))return res.status(401).json({error:"Please sign in to upload audio."});
 try{
  const result=await handleUpload({
   body:req.body,request:req,
   onBeforeGenerateToken:async(pathname)=>{
    if(!/^julietwrites-audio\//.test(pathname))throw new Error("Invalid audio upload location.");
    if(!/\.(mp3|m4a|wav|ogg|webm|aac)$/i.test(pathname))throw new Error("Choose an MP3, M4A, WAV, OGG, WebM or AAC file.");
    return {
     allowedContentTypes:["audio/mpeg","audio/mp4","audio/aac","audio/wav","audio/x-wav","audio/ogg","audio/webm","audio/x-m4a"],
     maximumSizeInBytes:25*1024*1024,
     addRandomSuffix:true
    };
   },
   onUploadCompleted:async()=>{}
  });
  return res.status(200).json(result);
 }catch(e){console.error("audio upload",e);return res.status(400).json({error:e.message||"Audio upload failed."})}
};
