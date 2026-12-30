const holder=document.getElementById("journal-list");
const params=new URLSearchParams(location.search);
const selectedId=params.get("id");
const STORE={saved:"jw_saved_poems_v1",recent:"jw_recent_poems_v1"};
const dateLabel=value=>new Date(value).toLocaleDateString(undefined,{year:"numeric",month:"long",day:"numeric"});
const safeText=(tag,text,className)=>{const node=document.createElement(tag);node.textContent=text||"";if(className)node.className=className;return node};
const readStore=key=>{try{return JSON.parse(localStorage.getItem(key)||"[]")}catch(_){return[]}};
const writeStore=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(_){}};
const pathKey=href=>{try{return new URL(href,location.origin).pathname+new URL(href,location.origin).search}catch(_){return String(href||"")}};
const isSaved=key=>readStore(STORE.saved).some(x=>x.key===key);
function notice(message){let n=document.querySelector(".jw-reader-notice");if(!n){n=document.createElement("div");n.className="jw-reader-notice";n.setAttribute("role","status");n.setAttribute("aria-live","polite");document.body.append(n)}n.textContent=message;n.classList.add("show");clearTimeout(notice.timer);notice.timer=setTimeout(()=>n.classList.remove("show"),3200)}
function saveEntry(item){let list=readStore(STORE.saved);list=list.some(x=>x.key===item.key)?list.filter(x=>x.key!==item.key):[item,...list];writeStore(STORE.saved,list.slice(0,100));document.querySelectorAll("[data-jw-save]").forEach(b=>{if(b.dataset.jwKey===item.key){const on=isSaved(item.key);b.classList.toggle("is-saved",on);b.setAttribute("aria-pressed",String(on));b.textContent=on?"♥ Saved":"♡ Save"}});document.querySelectorAll("[data-jw-saved-count]").forEach(el=>el.textContent=list.length);notice(isSaved(item.key)?"Saved to your reading list.":"Removed from your reading list.")}
function button(label,cls,fn){const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=label;b.addEventListener("click",fn);return b}
async function shareEntry(title,url){const full=new URL(url,location.origin).href;if(navigator.share){try{await navigator.share({title,text:"Read this reflection on Juliet Writes",url:full});return}catch(e){if(e.name==="AbortError")return}}try{await navigator.clipboard.writeText(full);notice("Link copied. Share it with someone who would enjoy it.")}catch(_){window.prompt("Copy this link:",full)}}
function setupList(entries){
 const grid=document.createElement("div");grid.className="journal-grid";
 entries.forEach(entry=>{
  const href="/journal?id="+encodeURIComponent(entry.id),key=pathKey(href),item={key,title:entry.title,href};
  const card=document.createElement("article");card.className="journal-card";
  const link=document.createElement("a");link.className="journal-card-main";link.href=href;
  link.append(safeText("span",entry.category||"Reflections","eyebrow"),safeText("time",dateLabel(entry.createdAt),"journal-date"),safeText("h2",entry.title));
  const preview=String(entry.content||"");link.append(safeText("p",preview.length>190?preview.slice(0,190).trim()+"…":preview,"journal-preview"),safeText("span","Read reflection","journal-read"));
  const save=button(isSaved(key)?"♥ Saved":"♡ Save","jw-save-card"+(isSaved(key)?" is-saved":""),()=>saveEntry(item));save.dataset.jwSave="1";save.dataset.jwKey=key;save.setAttribute("aria-pressed",String(isSaved(key)));
  card.append(link,save);grid.append(card);
 });
 const tools=document.createElement("section");tools.className="jw-library-tools";tools.setAttribute("aria-label","Find and save journal entries");
 tools.innerHTML='<div class="jw-search-wrap"><label for="jw-journal-search">Find a reflection</label><input id="jw-journal-search" type="search" placeholder="Search titles, categories and words…" autocomplete="off"></div><div class="jw-filter-row"><button type="button" class="jw-filter is-active" data-filter="all">All entries</button><button type="button" class="jw-filter" data-filter="saved">♡ Saved <span data-jw-saved-count>0</span></button><button type="button" class="jw-filter" data-filter="recent">Recently read</button></div><div class="jw-library-status" aria-live="polite"></div>';
 holder.append(tools);
 const input=tools.querySelector("input"),status=tools.querySelector(".jw-library-status"),filters=[...tools.querySelectorAll("[data-filter]")];let active="all";
 const apply=()=>{const q=input.value.trim().toLowerCase(),saved=readStore(STORE.saved).map(x=>x.key),recent=readStore(STORE.recent).map(x=>x.key);let count=0;
  [...grid.children].forEach((card,i)=>{const entry=entries[i],href="/journal?id="+encodeURIComponent(entry.id),key=pathKey(href),matches=(entry.title+" "+entry.category+" "+entry.content).toLowerCase().includes(q),filter=active==="all"||(active==="saved"&&saved.includes(key))||(active==="recent"&&recent.includes(key));card.hidden=!(matches&&filter);if(!card.hidden)count++});
  status.textContent=count?count+" reflection"+(count===1?"":"s")+" to explore":active==="saved"?"No saved reflections yet. Tap Save to keep one here.":active==="recent"?"Your recently read reflections will appear here.":"No entries match that search.";
 };
 input.addEventListener("input",apply);filters.forEach(b=>b.addEventListener("click",()=>{active=b.dataset.filter;filters.forEach(x=>x.classList.toggle("is-active",x===b));apply()}));
 holder.append(grid);tools.querySelector("[data-jw-saved-count]").textContent=readStore(STORE.saved).length;apply();
 const recent=readStore(STORE.recent).filter(x=>x.href&&x.href.startsWith("/journal")).slice(0,4);
 if(recent.length){const section=document.createElement("section");section.className="jw-recent-strip";section.innerHTML='<div><span class="section-label">PICK UP WHERE YOU LEFT OFF</span><h2>Recently read</h2></div><div class="jw-recent-links"></div>';const links=section.querySelector(".jw-recent-links");recent.forEach(x=>{const a=document.createElement("a");a.href=x.href;a.textContent=x.title+" →";links.append(a)});tools.insertAdjacentElement("afterend",section)}
}
async function downloadPdf(entry){
 if(!window.jspdf?.jsPDF){await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js";s.onload=resolve;s.onerror=reject;document.head.append(s)})}
 const doc=new window.jspdf.jsPDF({unit:"mm",format:"a4"}),W=210,H=297,margin=24;let page=1,y=50;
 const decorate=()=>{doc.setFillColor(250,247,241);doc.rect(0,0,W,H,"F");doc.setTextColor(239,231,216);doc.setFont("times","italic");doc.setFontSize(43);doc.text("Juliet Writes",W/2,H/2,{align:"center",angle:-32});doc.setDrawColor(185,162,122);doc.rect(10,10,W-20,H-20);doc.setTextColor(125,112,99);doc.setFontSize(10);doc.text("J U L I E T  W R I T E S",W/2,27,{align:"center"});doc.setFontSize(8);doc.text("Juliet Writes · Journal",W/2,285,{align:"center"});doc.text(String(page),W/2,290,{align:"center"});doc.setTextColor(185,162,122);doc.setFontSize(13);doc.setFont("times","bolditalic");doc.text("JW",W-19,278,{align:"right"})};
 decorate();doc.setTextColor(185,162,122);doc.setFont("times","italic");doc.setFontSize(10);doc.text("A REFLECTION BY JULIET ASAMOAH",W/2,y,{align:"center"});y+=16;doc.setTextColor(45,39,35);doc.setFont("times","bold");doc.setFontSize(23);
 const titleLines=doc.splitTextToSize(entry.title,W-margin*2);doc.text(titleLines,W/2,y,{align:"center"});y+=titleLines.length*10+10;doc.setFont("times","normal");doc.setFontSize(12);doc.setTextColor(45,39,35);
 const lines=String(entry.content||"").replace(/\r/g,"").split("\n");for(const p of lines){if(!p.trim()){y+=5;continue}for(const line of doc.splitTextToSize(p,W-margin*2-12)){if(y>H-35){page++;doc.addPage();decorate();y=48}doc.text(line,margin+6,y);y+=6.4}}
 doc.save((entry.title||"juliet-writes-journal").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".pdf");
}
async function setupDetail(entry){
 const href="/journal?id="+encodeURIComponent(entry.id),key=pathKey(href),item={key,title:entry.title,href};
 const recent=readStore(STORE.recent).filter(x=>x.key!==key);recent.unshift(item);writeStore(STORE.recent,recent.slice(0,12));
 const article=document.createElement("article");article.className="journal-detail poem-detail";
 const back=document.createElement("a");back.href="/journal";back.className="journal-back";back.textContent="← All journal entries";
 const category=safeText("span",entry.category||"Reflections","eyebrow");
 const title=safeText("h2",entry.title,"journal-detail-title");
 const date=safeText("time",dateLabel(entry.createdAt),"journal-date");
 const toolbar=document.createElement("div");toolbar.className="jw-reader-toolbar";toolbar.setAttribute("aria-label","Journal reading tools");
 const save=button(isSaved(key)?"♥ Saved":"♡ Save","jw-tool-button"+(isSaved(key)?" is-saved":""),()=>saveEntry(item));save.dataset.jwSave="1";save.dataset.jwKey=key;save.setAttribute("aria-pressed",String(isSaved(key)));
 let journalUtterance=null;
 const listen=button("▶ Listen","jw-tool-button",()=>{if(!("speechSynthesis"in window)){notice("Read-aloud is not supported by this browser.");return}if(speechSynthesis.paused){speechSynthesis.resume();listen.textContent="Ⅱ Listening";return}speechSynthesis.cancel();journalUtterance=new SpeechSynthesisUtterance(entry.title+". "+entry.content);journalUtterance.rate=.76;journalUtterance.pitch=.92;journalUtterance.volume=.82;journalUtterance.onstart=()=>listen.textContent="Ⅱ Listening";journalUtterance.onend=()=>listen.textContent="▶ Listen";journalUtterance.onerror=()=>listen.textContent="▶ Listen";speechSynthesis.speak(journalUtterance)});
 const pause=button("Ⅱ Pause","jw-tool-button",()=>{if(window.speechSynthesis){if(speechSynthesis.speaking&&!speechSynthesis.paused){speechSynthesis.pause();listen.textContent="▶ Resume"}else if(speechSynthesis.paused){speechSynthesis.cancel();listen.textContent="▶ Listen"}}});
 let font=Number(localStorage.getItem("jw_journal_font_size")||18);
 const body=safeText("p",entry.content,"journal-detail-body");body.style.whiteSpace="pre-wrap";body.style.fontSize=font+"px";
 const fontChange=delta=>{font=Math.max(14,Math.min(26,font+delta));body.style.fontSize=font+"px";try{localStorage.setItem("jw_journal_font_size",String(font))}catch(_){}};
 const smaller=button("A−","jw-tool-button",()=>fontChange(-1)),larger=button("A+","jw-tool-button",()=>fontChange(1));
 const mode=button("◐ Reading mode","jw-tool-button",()=>{document.body.classList.toggle("jw-reading-mode");mode.classList.toggle("is-active");mode.textContent=document.body.classList.contains("jw-reading-mode")?"◑ Exit reading mode":"◐ Reading mode"});
 const share=button("↗ Share","jw-tool-button",()=>shareEntry(entry.title,href));
 const pdf=button("↓ PDF","jw-tool-button",async()=>{pdf.disabled=true;pdf.textContent="Preparing…";try{await downloadPdf(entry)}catch(e){notice("PDF could not be created. Please try again.");console.error(e)}finally{pdf.disabled=false;pdf.textContent="↓ PDF"}});
  const txt=button("↓ Text","jw-tool-button",()=>{const content=[entry.title,entry.content,"© 2026 Juliet Asamoah. All Rights Reserved.","— Juliet Writes"].join(String.fromCharCode(10,10)),blob=new Blob([content],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(entry.title||"reflection").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 toolbar.append(save,listen,pause,smaller,larger,mode,share,pdf,txt);
 article.append(back,category,title,date,toolbar,body);
 const audioWrap=document.createElement("section");audioWrap.className="jw-poem-audio";audioWrap.innerHTML='<span class="eyebrow">LISTEN TO THIS REFLECTION</span><h3>Words, spoken aloud.</h3><p>Listen to Juliet’s own reading, when a recording is available.</p><div class="jw-audio-holder">Checking for an audio reading…</div>';article.append(audioWrap);
 try{const audioResponse=await fetch("/api/journal?audioFor="+encodeURIComponent(entry.id),{cache:"no-store"});const audioData=await audioResponse.json();const slot=audioWrap.querySelector(".jw-audio-holder");if(audioData.audio){const player=document.createElement("audio");player.controls=true;player.preload="none";player.src=audioData.audio.url;player.setAttribute("aria-label","Juliet reading "+entry.title);slot.replaceChildren(player)}else{audioWrap.hidden=true}}catch(_){audioWrap.hidden=true}
 const progress=document.createElement("div");progress.className="jw-reading-progress";progress.innerHTML="<span></span>";document.body.append(progress);const update=()=>{const max=document.documentElement.scrollHeight-innerHeight;progress.firstElementChild.style.width=(max>0?Math.min(100,scrollY/max*100):0)+"%"};window.addEventListener("scroll",update,{passive:true});update();
 const engagement=document.createElement("section");engagement.className="reader-engagement panel";engagement.innerHTML='<h2>A space for readers</h2><div class="like-row"><button type="button" id="journal-like-button" class="button button-outline">♡ Like this reflection</button><span id="journal-like-count" class="featured-meta">Loading likes…</span></div><div class="reader-reflections"><h3>Reader reflections</h3><div id="journal-approved-reflections"><p class="hint">Loading reflections…</p></div></div><form id="journal-response-form" class="reader-response-form"><h3>Leave a reflection</h3><p class="hint">Your response will be reviewed before it appears publicly.</p><label class="field"><span>Your name (optional)</span><input id="journal-display-name" maxlength="60" placeholder="Anonymous"></label><label class="field"><span>Your reflection</span><textarea id="journal-reflection" maxlength="1200" required placeholder="What did this entry make you think about?"></textarea></label><button class="button button-solid" type="submit">Submit reflection ↗</button><p id="journal-response-status" class="status" role="status"></p></form>';
 article.append(engagement);holder.append(article);
 const api="/api/engagement",id=String(entry.id),likeButton=engagement.querySelector("#journal-like-button"),count=engagement.querySelector("#journal-like-count"),reflections=engagement.querySelector("#journal-approved-reflections"),form=engagement.querySelector("#journal-response-form"),responseStatus=engagement.querySelector("#journal-response-status");
 const renderEngagement=async()=>{try{const r=await fetch(api+"?poemId="+encodeURIComponent(id),{cache:"no-store"});if(!r.ok)throw new Error();const d=await r.json();count.textContent=d.likes+" likes";reflections.replaceChildren();if(!d.responses.length){reflections.append(safeText("p","Be the first to share a thoughtful response.","hint"))}else d.responses.forEach(x=>{const box=document.createElement("article");box.className="reader-reflection";box.append(safeText("p",x.reflection),safeText("small",(x.displayName||"Anonymous")+" · "+dateLabel(x.createdAt)));reflections.append(box)})}catch(_){count.textContent="Likes unavailable";reflections.textContent="Reader reflections are temporarily unavailable."}};
 likeButton.onclick=async()=>{likeButton.disabled=true;try{const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({poemId:id,action:"like"})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not record your like.");count.textContent=d.likes+" likes";likeButton.textContent=d.liked?"♥ Thank you for liking":"♡ Like this reflection"}catch(e){notice(e.message)}finally{likeButton.disabled=false}};
 form.onsubmit=async e=>{e.preventDefault();responseStatus.textContent="Submitting…";try{const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({poemId:id,displayName:engagement.querySelector("#journal-display-name").value,reflection:engagement.querySelector("#journal-reflection").value})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not submit your reflection.");form.reset();responseStatus.textContent=d.message||"Thank you. Your reflection is awaiting review."}catch(e){responseStatus.textContent=e.message}};
 likeButton.textContent="♡ Like this reflection";renderEngagement();
 document.title=entry.title+" — Journal | Juliet Writes";
}
async function loadJournal(){
 try{
  if(!holder)return;
  const response=await fetch("/api/journal",{cache:"no-store"});if(!response.ok)throw new Error("The journal could not be loaded right now.");
  const data=await response.json(),entries=data.entries||[];
  if(selectedId){const entry=entries.find(x=>String(x.id)===selectedId);if(!entry){holder.append(safeText("h2","This entry could not be found."),safeText("p","It may have been moved or removed.","journal-empty-copy"));return}await setupDetail(entry);return}
  if(!entries.length){const empty=document.createElement("section");empty.className="empty-state";empty.append(safeText("span","A SPACE TO THINK","eyebrow"),safeText("h2","Something will be written here."),safeText("p","The journal is open, waiting for Juliet's thoughts and reflections.","journal-empty-copy"));holder.append(empty);return}
  setupList(entries);
 }catch(error){holder.append(safeText("p",error.message,"journal-empty-copy"))}
}
loadJournal();