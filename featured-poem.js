/* Keep the homepage featured slot synced to Juliet's newest published poem. */
(async()=>{
 const title=document.querySelector("[data-featured-title]");
 const excerpt=document.querySelector("[data-featured-excerpt]");
 const link=document.querySelector("[data-featured-link]");
 if(!title||!excerpt||!link)return;
 try{
  const response=await fetch("/api/poems",{cache:"no-store"});
  if(!response.ok)return;
  const data=await response.json();
  const poems=Array.isArray(data.poems)?data.poems:[];
  if(!poems.length)return;
  const latest=poems.slice().sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0))[0];
  title.textContent=latest.title||"Featured poem";
  const lines=String(latest.content||"").trim().split(/\r?\n/).filter(Boolean);
  excerpt.textContent=lines.slice(0,6).join("\n");
  link.href="/poem/"+encodeURIComponent(latest.slug||latest.id);
 }catch(error){console.warn("Featured poem could not be refreshed:",error)}
})();
