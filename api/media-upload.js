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
    const ext=String(pathname).toLowerCase();
    if(!/\.(png|jpe?g|webp|gif)$/i.test(ext))throw new Error("Only image files are allowed.");
    return {allowedContentTypes:["image/jpeg","image/png","image/webp","image/gif"],maximumSizeInBytes:8*1024*1024,addRandomSuffix:true};
   },
   onUploadCompleted:async()=>{}
  });
  return res.status(200).json(jsonResponse);
 }catch(e){console.error("media upload",e);return res.status(400).json({error:e.message||"Upload failed."});}
};
