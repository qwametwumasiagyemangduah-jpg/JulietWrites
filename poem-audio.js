(()=> {
 const dataEl=document.getElementById("poem-data");
 if(!dataEl)return;
 let poem;try{poem=JSON.parse(dataEl.textContent||"{}")}catch(_){return}
 const card=document.querySelector(".poem-detail .poem-card");
 if(!card||!poem.id)return;
 fetch("/api/poem-audio?poemId="+encodeURIComponent(poem.id),{credentials:"same-origin"})
  .then(r=>r.ok?r.json():null).then(data=>{
   if(!data||!data.audio||!data.audio.url)return;
   const section=document.createElement("section");section.className="jw-poem-audio";
   section.innerHTML='<div class="jw-audio-copy"><span class="featured-meta">A LISTENING MOMENT</span><h3>Hear Juliet read this poem</h3><p>Listen to the poem in Juliet’s own voice.</p></div>';
   const player=document.createElement("audio");player.controls=true;player.preload="none";player.src=data.audio.url;player.setAttribute("aria-label","Juliet reading "+(poem.title||"this poem"));
   section.append(player);
   const title=card.querySelector("h2");if(title)title.insertAdjacentElement("afterend",section);else card.prepend(section);
  }).catch(()=>{});
})();
