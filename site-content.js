(async()=>{
 try{
  const response=await fetch("/api/site-content",{cache:"no-store"});if(!response.ok)return;
  const {content={}}=await response.json();
  const setText=(selector,key)=>{const el=document.querySelector(selector);if(el&&content[key]){el.textContent=content[key];if(key.toLowerCase().includes("headline")||key.toLowerCase().includes("heading"))el.style.whiteSpace="pre-line"}};
  if(content.homeTitle){document.title=content.homeTitle;const og=document.querySelector('meta[property="og:title"]');if(og)og.content=content.homeTitle}
  if(content.siteDescription){const meta=document.querySelector('meta[name="description"]');if(meta)meta.content=content.siteDescription;const og=document.querySelector('meta[property="og:description"]');if(og)og.content=content.siteDescription}
  setText(".hero h1","homeHeadline");setText(".hero-copy","homeCopy");
  if(location.pathname==="/poems"){setText(".page-hero h1","poetryHeadline");setText(".page-hero p","poetryCopy")}
  if(location.pathname==="/journal"){setText(".page-hero h1","journalHeadline");setText(".page-hero p","journalCopy")}
  if(location.pathname==="/"){
   setText(".writer-intro .intro-text h2","introHeading");const p=document.querySelector(".writer-intro .intro-text p");if(p&&content.introCopy)p.textContent=content.introCopy;
   const img=document.querySelector(".writer-photo");if(img&&content.writerPhoto)img.src=content.writerPhoto;
   const featured=document.querySelector(".featured-card a.text-link");if(featured&&content.featuredPoemSlug)featured.href="/poem/"+content.featuredPoemSlug.replace(/^\/+|^poem\//,"");
  }
  if(location.pathname==="/about"||location.pathname==="/about.html"){
   setText(".page-hero h1","aboutHeadline");setText(".page-hero p","aboutCopy");setText(".intro-text h2","aboutStoryHeading");
   const ps=document.querySelectorAll(".intro-text p");if(ps[0]&&content.aboutStory1)ps[0].textContent=content.aboutStory1;if(ps[1]&&content.aboutStory2)ps[1].textContent=content.aboutStory2;
   const imgs=document.querySelectorAll(".portrait-grid img");["aboutPhoto1","aboutPhoto2","aboutPhoto3"].forEach((k,i)=>{if(imgs[i]&&content[k])imgs[i].src=content[k]});
  }
  document.querySelectorAll(".footer-social a").forEach(a=>{const n=(a.getAttribute("aria-label")||a.textContent||"").trim().toLowerCase();if(n==="instagram"&&content.instagram)a.href=content.instagram;if(n==="tiktok"&&content.tiktok)a.href=content.tiktok});
 }catch(e){console.warn("Website content could not be loaded.",e)}
})();
