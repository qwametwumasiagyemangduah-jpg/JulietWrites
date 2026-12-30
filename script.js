const motionStyles=document.createElement('link');motionStyles.rel='stylesheet';motionStyles.href='/motion.css';document.head.appendChild(motionStyles);
document.getElementById('year')&&(document.getElementById('year').textContent=new Date().getFullYear());const menu=document.querySelector('.menu-toggle'),nav=document.querySelector('.nav');if(menu&&nav){menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',open?'true':'false');menu.setAttribute('aria-label',open?'Close navigation':'Open navigation')});nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation')}))}
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));}
(()=>{const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;const header=document.querySelector('.site-header');const updateHeader=()=>{if(header)header.classList.toggle('jw-scrolled',window.scrollY>24)};updateHeader();window.addEventListener('scroll',updateHeader,{passive:true});if(reduce)return;
const targets=document.querySelectorAll('main section:not(.hero),.page-hero,.poem-title-card,.journal-card,.poem-list>.poem-card,.portrait-grid figure,.reader-engagement,.intro-text,.featured-card,.discover-card,.closing,.about-content,.contact-card,.gallery-item');
targets.forEach((el,i)=>{if(el.classList.contains('reveal')||el.classList.contains('jw-reveal'))return;el.classList.add('jw-reveal');if(el.matches('.poem-title-card,.journal-card,.portrait-grid figure,.discover-card'))el.style.setProperty('--jw-delay',((i%4)*85)+'ms');});
if(!('IntersectionObserver'in window)){targets.forEach(el=>el.classList.add('jw-visible'));return;}
const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('jw-visible');observer.unobserve(entry.target);}})},{threshold:.12,rootMargin:'0px 0px -45px 0px'});targets.forEach(el=>observer.observe(el));
})();

// Juliet Writes reader toolkit: saved poems, search, recent reads, reading controls and audio.
(()=> {
  const STORE={saved:"jw_saved_poems_v1",recent:"jw_recent_poems_v1"};
  const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||"[]")}catch(_){return[]}};
  const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(_){}};
  const pathKey=(href)=>{try{const u=new URL(href,location.origin);return u.pathname}catch(_){return String(href||"")}};
  const titleOf=(card)=>card.querySelector("h2,h3")?.textContent?.trim()||"Untitled poem";
  const hrefOf=(card)=>card.matches("a[href]")?card.getAttribute("href"):card.querySelector("a[href]")?.getAttribute("href")||"";
  const saved=()=>read(STORE.saved);
  const recent=()=>read(STORE.recent);
  const isSaved=(key)=>saved().some(x=>x.key===key);
  const toggleSaved=(item)=>{
    let list=saved();
    if(list.some(x=>x.key===item.key))list=list.filter(x=>x.key!==item.key);
    else list.unshift(item);
    write(STORE.saved,list.slice(0,100));
    document.querySelectorAll("[data-jw-save]").forEach(b=>{if(b.dataset.jwKey===item.key){const active=isSaved(item.key);b.classList.toggle("is-saved",active);b.setAttribute("aria-pressed",String(active));b.textContent=active?"♥ Saved":"♡ Save"}});
    updateSavedCount();
  };
  function updateSavedCount(){
    document.querySelectorAll("[data-jw-saved-count]").forEach(el=>el.textContent=saved().length);
  }
  function makeButton(label,cls,fn){
    const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=label;b.addEventListener("click",fn);return b;
  }
  async function shareItem(title,url){
    const full=new URL(url||location.href,location.origin).href;
    if(navigator.share){try{await navigator.share({title,text:"Read this on Juliet Writes",url:full});return}catch(e){if(e.name==="AbortError")return}}
    try{await navigator.clipboard.writeText(full);announce("Link copied. Share it with someone who would enjoy it.");}
    catch(_){window.prompt("Copy this link:",full)}
  }
  let noticeTimer;
  function announce(message){
    let n=document.querySelector(".jw-reader-notice");
    if(!n){n=document.createElement("div");n.className="jw-reader-notice";n.setAttribute("role","status");n.setAttribute("aria-live","polite");document.body.appendChild(n)}
    n.textContent=message;n.classList.add("show");clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.remove("show"),3200);
  }
  const listCards=[...document.querySelectorAll(".poem-title-card")];
  const journalCards=[...document.querySelectorAll(".journal-card")];
  if(listCards.length){
    const grid=listCards[0].parentElement;
    const tools=document.createElement("section");tools.className="jw-library-tools";tools.setAttribute("aria-label","Find and save poetry");
    tools.innerHTML='<div class="jw-search-wrap"><label for="jw-poem-search">Find a poem</label><input id="jw-poem-search" type="search" placeholder="Search titles and words…" autocomplete="off"></div><div class="jw-filter-row"><button type="button" class="jw-filter is-active" data-filter="all">All poems</button><button type="button" class="jw-filter" data-filter="saved">♡ Saved <span data-jw-saved-count>0</span></button><button type="button" class="jw-filter" data-filter="recent">Recently read</button></div><div class="jw-library-status" aria-live="polite"></div>';
    grid.parentElement.insertBefore(tools,grid);
    const search=tools.querySelector("input"),status=tools.querySelector(".jw-library-status"),filters=[...tools.querySelectorAll("[data-filter]")];
    let active="all";
    listCards.forEach(card=>{
      const href=hrefOf(card),key=pathKey(href),item={key,title:titleOf(card),href};
      const b=makeButton(isSaved(key)?"♥ Saved":"♡ Save","jw-save-card"+(isSaved(key)?" is-saved":""),e=>{e.preventDefault();e.stopPropagation();toggleSaved(item)});
      b.dataset.jwSave="1";b.dataset.jwKey=key;b.setAttribute("aria-pressed",String(isSaved(key)));b.setAttribute("aria-label",(isSaved(key)?"Remove saved poem ":"Save poem ")+item.title);
      card.appendChild(b);
    });
    const apply=()=>{
      const q=search.value.trim().toLowerCase(),s=saved().map(x=>x.key),r=recent().map(x=>x.key);
      let visible=0;
      listCards.forEach(card=>{
        const href=hrefOf(card),key=pathKey(href),matchText=(titleOf(card)+" "+card.textContent).toLowerCase().includes(q);
        const matchFilter=active==="all"||(active==="saved"&&s.includes(key))||(active==="recent"&&r.includes(key));
        card.hidden=!(matchText&&matchFilter);if(!card.hidden)visible++;
      });
      status.textContent=visible?visible+" poem"+(visible===1?"":"s")+" to explore":(active==="saved"?"No saved poems yet. Tap Save on a poem to keep it here.":active==="recent"?"Your recently read poems will appear here.":"No poems match that search.");
    };
    search.addEventListener("input",apply);
    filters.forEach(b=>b.addEventListener("click",()=>{active=b.dataset.filter;filters.forEach(x=>x.classList.toggle("is-active",x===b));apply()}));
    updateSavedCount();apply();
    const history=recent().filter(x=>x.href).slice(0,4);
    if(history.length){
      const section=document.createElement("section");section.className="jw-recent-strip";
      section.innerHTML='<div><span class="section-label">PICK UP WHERE YOU LEFT OFF</span><h2>Recently read</h2></div><div class="jw-recent-links"></div>';
      const links=section.querySelector(".jw-recent-links");
      history.forEach(x=>{const a=document.createElement("a");a.href=x.href;a.textContent=x.title+" →";links.appendChild(a)});
      tools.insertAdjacentElement("afterend",section);
    }
  }
  if(journalCards.length){
    const grid=journalCards[0].parentElement,tools=document.createElement("div");tools.className="jw-library-tools jw-journal-search";
    tools.innerHTML='<div class="jw-search-wrap"><label for="jw-journal-search">Search reflections</label><input id="jw-journal-search" type="search" placeholder="Search journal entries…" autocomplete="off"></div><div class="jw-library-status" aria-live="polite"></div>';
    grid.parentElement.insertBefore(tools,grid);
    const input=tools.querySelector("input"),status=tools.querySelector(".jw-library-status");
    input.addEventListener("input",()=>{let n=0;const q=input.value.toLowerCase();journalCards.forEach(c=>{c.hidden=!((c.textContent||"").toLowerCase().includes(q));if(!c.hidden)n++});status.textContent=n+" reflection"+(n===1?"":"s")+" found"});
  }
  const detail=document.querySelector(".poem-detail .poem-card");
  if(detail){
    const title=detail.querySelector("h2")?.textContent?.trim()||"A poem by Juliet";
    const key=location.pathname,item={key,title,href:location.pathname};
    const list=recent().filter(x=>x.key!==key);list.unshift(item);write(STORE.recent,list.slice(0,12));
    const toolbar=document.createElement("div");toolbar.className="jw-reader-toolbar";toolbar.setAttribute("aria-label","Poem reading tools");
    const save=makeButton(isSaved(key)?"♥ Saved":"♡ Save","jw-tool-button"+(isSaved(key)?" is-saved":""),()=>toggleSaved(item));save.dataset.jwSave="1";save.dataset.jwKey=key;save.setAttribute("aria-pressed",String(isSaved(key)));
    const listen=makeButton("▶ Listen","jw-tool-button",()=>speak());
    const stop=makeButton("Ⅱ Pause","jw-tool-button",()=>{if(window.speechSynthesis?.speaking){window.speechSynthesis.pause();announce("Reading paused.")}});
    const larger=makeButton("A+","jw-tool-button",()=>changeFont(1));
    const smaller=makeButton("A−","jw-tool-button",()=>changeFont(-1));
    const share=makeButton("↗ Share","jw-tool-button",()=>shareItem(title,location.href));
    const mode=makeButton("◐ Reading mode","jw-tool-button",()=>{document.body.classList.toggle("jw-reading-mode");mode.classList.toggle("is-active");mode.textContent=document.body.classList.contains("jw-reading-mode")?"◑ Exit reading mode":"◐ Reading mode"});
    toolbar.append(save,listen,stop,smaller,larger,mode,share);
    const heading=detail.querySelector("h2");if(heading)heading.insertAdjacentElement("beforebegin",toolbar);else detail.prepend(toolbar);
    const body=detail.querySelector(".poem-body");let fontSize=Number(localStorage.getItem("jw_poem_font_size")||18);
    function changeFont(delta){fontSize=Math.min(26,Math.max(14,fontSize+delta));if(body)body.style.fontSize=fontSize+"px";try{localStorage.setItem("jw_poem_font_size",String(fontSize))}catch(_){}}
    if(body){fontSize=Math.min(26,Math.max(14,fontSize));body.style.fontSize=fontSize+"px"}
    function speak(){
      if(!body||!("speechSynthesis"in window)){announce("Read-aloud is not supported by this browser.");return}
      window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(title+". "+body.innerText);utterance.rate=.88;utterance.pitch=1;utterance.onstart=()=>{listen.textContent="Ⅱ Listening";};utterance.onend=()=>{listen.textContent="▶ Listen"};utterance.onerror=()=>{listen.textContent="▶ Listen";announce("Audio reading could not start.")};window.speechSynthesis.speak(utterance);
    }
    stop.addEventListener("click",()=>{if(window.speechSynthesis){window.speechSynthesis.cancel();listen.textContent="▶ Listen";announce("Read-aloud stopped.")}});
    const progress=document.createElement("div");progress.className="jw-reading-progress";progress.innerHTML="<span></span>";document.body.appendChild(progress);
    const updateProgress=()=>{const max=document.documentElement.scrollHeight-innerHeight;progress.firstElementChild.style.width=(max>0?Math.min(100,scrollY/max*100):0)+"%"};window.addEventListener("scroll",updateProgress,{passive:true});updateProgress();
    window.addEventListener("pagehide",()=>{if(window.speechSynthesis)window.speechSynthesis.cancel()});
  }
  // Surface saved and recent reading on the homepage without changing the editorial layout.
  if(location.pathname==="/"||location.pathname==="/index.html"){
    const picks=[...recent(),...saved()].filter((x,i,a)=>x.href&&a.findIndex(y=>y.key===x.key)===i).slice(0,3);
    if(picks.length){const section=document.createElement("section");section.className="jw-home-library section-pad";section.innerHTML='<div class="section-label">YOUR READING SPACE</div><h2>Keep the words<br><em>close.</em></h2><div class="jw-home-library-links"></div>';const links=section.querySelector(".jw-home-library-links");picks.forEach(x=>{const a=document.createElement("a");a.href=x.href;a.textContent=x.title+" →";links.appendChild(a)});const closing=document.querySelector(".closing");if(closing)closing.insertAdjacentElement("beforebegin",section);else document.querySelector("main")?.append(section)}
  }
  updateSavedCount();
})();
