const root=document.getElementById("admin-root"), page=root.dataset.page;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(url,options={}){const r=await fetch(url,{credentials:"same-origin",...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Something went wrong.");return d}
const links=[["dashboard","Overview"],["poems","Poetry"],["audio","Audio readings"],["journal","Journal"],["media","Media library"],["website","Website editor"],["readers","Readers"]];
const titles={dashboard:"Overview",poems:"Poetry",audio:"Audio readings",journal:"Journal",media:"Media library",website:"Website editor",readers:"Readers"};
function shell(){root.innerHTML=`<div class="layout"><aside class="sidebar"><a class="admin-brand" href="/admin/dashboard.html">Juliet <span>Writes.</span></a><p class="side-label">MANAGE YOUR WEBSITE</p><nav class="side-nav">${links.map(([id,label])=>`<a class="${page===id?"active":""}" href="/admin/${id}.html">${label}</a>`).join("")}</nav><div class="side-bottom"><a href="/" target="_blank" rel="noopener">View live website ↗</a><button id="logout" class="secondary">Log out</button></div></aside><main class="main-area"><header class="topbar"><h2>${titles[page]}</h2><span class="user-pill">Owner dashboard</span></header><div id="page-content"></div></main></div>`;
 $("logout").addEventListener("click",async()=>{try{await api("/api/logout",{method:"POST",body:"{}"})}finally{location.href="/admin.html"}});
}
function status(msg,error=false){const el=$("status");if(el){el.textContent=msg;el.classList.toggle("error",error)}}
function pageIntro(title,desc){return `<div class="page-intro"><p class="eyebrow">JULIET WRITES OWNER SPACE</p><h1>${title}</h1><p class="muted">${desc}</p></div>`}
async function dashboard(){
 const [poems,journal,eng,media,audio,journalAudio]=await Promise.all([api("/api/poems?manage=1"),api("/api/journal?manage=1"),api("/api/engagement?manage=1"),api("/api/media"),api("/api/poems?audioManage=1"),api("/api/journal?audioManage=1")]);
 const recent=eng.responses.slice(0,5);
 const top=eng.topPoems||[];
 const safeDate=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?"":d.toLocaleDateString(undefined,{day:"numeric",month:"short"})};
 const recentHtml=recent.length?recent.map(x=>`<article class="activity-item"><div class="activity-mark">“</div><div class="activity-copy"><div class="activity-heading"><strong>${esc(x.displayName)}</strong><span class="activity-status ${esc(x.status)}">${esc(x.status)}</span></div><p>${esc(x.reflection)}</p><small>${esc(x.poemTitle||x.poemId)} · ${safeDate(x.createdAt)}</small></div></article>`).join(""):'<p class="hint">No reader comments yet. New reflections will appear here.</p>';
 const topHtml=top.length?top.map((x,i)=>`<div class="rank-row"><span class="rank-number">${String(i+1).padStart(2,"0")}</span><div class="rank-info"><strong>${esc(x.title)}</strong><small>${x.reflections} reader reflections</small></div><span class="rank-likes">♥ ${x.likes}</span></div>`).join(""):'<p class="hint">Publish a poem to start building its engagement history.</p>';
 $("page-content").innerHTML=pageIntro("A home for everything.","A clear view of Juliet's writing, readers and website activity.")+
 `<section class="analytics-grid">
  <article class="stat-card"><span class="stat-label">Published poems</span><strong>${poems.poems.length}</strong><a href="/admin/poems.html">Manage poetry ↗</a></article>
  <article class="stat-card"><span class="stat-label">Journal entries</span><strong>${journal.entries.length}</strong><a href="/admin/journal.html">Manage journal ↗</a></article>
  <article class="stat-card"><span class="stat-label">Total likes</span><strong>${eng.summary.likes}</strong><span class="stat-foot">Across all poems</span></article>
  <article class="stat-card"><span class="stat-label">Reader reflections</span><strong>${eng.summary.totalResponses??eng.responses.length}</strong><span class="stat-foot">${eng.summary.pending} awaiting review</span></article>
  <article class="stat-card"><span class="stat-label">Audio readings</span><strong>${audio.audios.length+journalAudio.audios.length}</strong><a href="/admin/audio.html">Manage audio ↗</a></article>
  <article class="stat-card"><span class="stat-label">Media files</span><strong>${media.blobs.length}</strong><a href="/admin/media.html">Open media library ↗</a></article>
 </section>
 <div class="analytics-columns">
  <section class="analytics-panel"><div class="panel-heading"><div><p class="eyebrow">READER FAVOURITES</p><h2>Most-liked poems</h2></div><a href="/admin/poems.html">Manage poetry ↗</a></div><div class="rank-list">${topHtml}</div><p class="analytics-note">Ranked by likes, with reader reflections used to break ties. This dashboard does not count page views.</p></section>
  <section class="analytics-panel"><div class="panel-heading"><div><p class="eyebrow">COMMUNITY</p><h2>Recent comments</h2></div><a href="/admin/readers.html">Moderate all ↗</a></div><div class="activity-list">${recentHtml}</div></section>
 </div>
 <div class="dashboard-footer"><span>Website editor</span><a href="/admin/website.html">Update public pages and images ↗</a><span>Reader moderation</span><a href="/admin/readers.html">${eng.summary.pending} comments waiting for review ↗</a></div>`;
}
function itemRow(title,sub,buttons){return `<div class="row"><div><h3>${esc(title)}</h3><small>${esc(sub)}</small></div><div class="row-actions">${buttons}</div></div>`}
async function writing(kind){
 const poem=kind==="poem",plural=poem?"poems":"entries",endpoint=poem?"/api/poems":"/api/journal";
 const title=poem?"Poetry":"Journal",intro=poem?"Create, edit and publish poems.":"Write and manage journal entries.";
 $("page-content").innerHTML=pageIntro(title,intro)+`<section class="form-card"><h2 class="section-title" id="form-title">Create a new ${poem?"poem":"journal entry"}</h2><form id="write-form"><input type="hidden" id="entry-id"><div class="field"><span>Title</span><input id="entry-title" maxlength="${poem?120:140}" required></div>${poem?"":'<div class="field"><span>Category</span><select id="entry-category"><option>Reflections</option><option>Faith & Purpose</option><option>Life & Growth</option><option>Personal Thoughts</option></select></div>'}<div class="field"><span>${poem?"Poem":"Entry"} text</span><textarea id="entry-content" maxlength="${poem?20000:30000}" required></textarea></div><div class="actions"><button class="primary" type="submit" id="save-entry">Publish ${poem?"poem":"entry"}</button><button class="secondary" type="button" id="cancel-entry">Clear</button></div><p id="status" class="status" role="status"></p></form></section><section class="form-card"><h2 class="section-title">Published ${plural}</h2><div id="entry-list" class="hint">Loading…</div></section>`;
 const form=$("write-form"),list=$("entry-list");
 function reset(){form.reset();$("entry-id").value="";$("form-title").textContent="Create a new "+(poem?"poem":"journal entry");$("save-entry").textContent="Publish "+(poem?"poem":"entry")}
 async function load(){const d=await api(endpoint+"?manage=1");list.innerHTML=d[poem?"poems":"entries"].length?d[poem?"poems":"entries"].map(x=>itemRow(x.title,new Date(x.createdAt).toLocaleDateString(),`<button data-edit="${esc(x.id)}">Edit</button><button class="delete" data-delete="${esc(x.id)}">Delete</button>`)).join(""):'<p class="hint">Nothing published yet.</p>';
  list.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{const x=d[poem?"poems":"entries"].find(v=>String(v.id)===b.dataset.edit);$("entry-id").value=x.id;$("entry-title").value=x.title;$("entry-content").value=x.content;if(!poem)$("entry-category").value=x.category||"Reflections";$("form-title").textContent="Edit "+(poem?"poem":"journal entry");$("save-entry").textContent="Save changes";form.scrollIntoView({behavior:"smooth"})});
  list.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{const x=d[poem?"poems":"entries"].find(v=>String(v.id)===b.dataset.delete);if(!confirm("Permanently delete “"+x.title+"”?"))return;try{await api(endpoint,{method:"DELETE",body:JSON.stringify({id:x.id})});await load()}catch(e){status(e.message,true)}});
 }
 form.onsubmit=async e=>{e.preventDefault();status("Saving…");const id=$("entry-id").value;const body={id,title:$("entry-title").value,content:$("entry-content").value};if(!poem)body.category=$("entry-category").value;try{await api(endpoint,{method:id?"PUT":"POST",body:JSON.stringify(body)});status(id?"Changes saved.":"Published successfully.");reset();await load()}catch(e){status(e.message,true)}};
 $("cancel-entry").onclick=reset;await load();
}
async function readers(){
 $("page-content").innerHTML=pageIntro("The people reading her words.","Review reader reflections before they appear publicly.")+`<div class="grid" id="reader-stats"></div><section class="form-card"><h2 class="section-title">Reader reflections</h2><div id="reader-list" class="hint">Loading…</div><p id="status" class="status"></p></section>`;
 const d=await api("/api/engagement?manage=1");$("reader-stats").innerHTML=[["Likes",d.summary.likes],["Awaiting review",d.summary.pending],["Published reflections",d.summary.approved]].map(([a,b])=>`<div class="card"><p>${a}</p><div class="metric">${b}</div></div>`).join("");
 const holder=$("reader-list");holder.innerHTML=d.responses.length?d.responses.map(x=>`<article class="row"><div style="flex:1;min-width:0"><h3>${esc(x.displayName)} · ${esc(x.status.toUpperCase())}</h3><small>Writing: ${esc(x.poemId)} · ${new Date(x.createdAt).toLocaleString()}</small><p style="white-space:pre-wrap;line-height:1.7">${esc(x.reflection)}</p></div><div class="row-actions">${x.status!=="approved"?`<button data-moderate="${x.id}" data-status="approved">Approve</button>`:""}${x.status!=="rejected"?`<button data-moderate="${x.id}" data-status="rejected">Reject</button>`:""}<button class="delete" data-remove="${x.id}">Delete</button></div></article>`).join(""):'<p class="hint">No reader reflections yet.</p>';
 holder.querySelectorAll("[data-moderate]").forEach(b=>b.onclick=async()=>{try{await api("/api/engagement",{method:"PATCH",body:JSON.stringify({id:Number(b.dataset.moderate),status:b.dataset.status})});await readers()}catch(e){status(e.message,true)}});
 holder.querySelectorAll("[data-remove]").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this reflection?"))return;try{await api("/api/engagement",{method:"DELETE",body:JSON.stringify({id:Number(b.dataset.remove)})});await readers()}catch(e){status(e.message,true)}});
}
async function media(){
 $("page-content").innerHTML=pageIntro("Your image collection.","Upload and organise Juliet's photographs, logos and artwork. Uploads are stored securely and can be assigned to public pages in Website editor.")+`<section class="form-card"><h2 class="section-title">Upload images</h2><form id="upload-form"><div class="field"><span>Choose image files · JPG, PNG, WEBP or GIF · 8 MB max each</span><input id="media-files" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple required></div><button class="primary" type="submit">Upload selected images</button><p id="status" class="status"></p></form></section><section class="form-card"><h2 class="section-title">Media library</h2><div id="media-grid" class="media-grid">Loading…</div></section>`;
 async function load(){const d=await api("/api/media");const g=$("media-grid");g.innerHTML=d.blobs.length?d.blobs.map(b=>`<article class="media-item"><img src="${esc(b.url)}" alt=""><p>${esc(b.pathname)}</p><p>${(b.size/1024).toFixed(0)} KB · ${new Date(b.uploadedAt).toLocaleDateString()}</p><div class="actions"><button class="tiny-btn" data-copy="${esc(b.url)}">Copy URL</button><button class="tiny-btn" data-delete="${esc(b.url)}">Delete</button></div></article>`).join(""):'<p class="hint">Your media library is empty.</p>';
  g.querySelectorAll("[data-copy]").forEach(b=>b.onclick=async()=>{await navigator.clipboard.writeText(b.dataset.copy);status("Image URL copied. Paste it into Website editor.")});
  g.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this image from storage? Pages using it may show a broken image."))return;try{await api("/api/media",{method:"DELETE",body:JSON.stringify({url:b.dataset.delete})});await load()}catch(e){status(e.message,true)}});
 }
 $("upload-form").onsubmit=async e=>{e.preventDefault();const files=[...$("media-files").files];if(!files.length)return;status("Uploading "+files.length+" image(s)…");try{const {upload}=await import("https://esm.sh/@vercel/blob@1.1.1/client");for(const file of files){if(file.size>8*1024*1024)throw new Error(file.name+" is larger than 8 MB.");await upload("julietwrites/"+file.name,file,{access:"public",handleUploadUrl:"/api/media-upload"})}status("Upload complete.");$("upload-form").reset();await load()}catch(e){status(e.message,true)}};
 await load();
}

async function audio(){
 $("page-content").innerHTML=pageIntro("Let the writing be heard.","Upload Juliet's own voice reading a poem or journal entry. Each recording will appear on its public reading page.")+
 '<section class="form-card"><h2 class="section-title">Add an audio reading</h2><form id="audio-form">'+
 '<label class="field"><span>Writing type</span><select id="audio-kind"><option value="poem">Poem</option><option value="journal">Journal entry</option></select></label>'+
 '<label class="field"><span>Choose a published piece</span><select id="audio-writing" required><option value="">Loading published writing…</option></select></label>'+
 '<label class="field"><span>Audio recording · MP3, M4A, WAV, OGG, WebM or AAC · 25 MB max</span><input id="audio-file" type="file" accept="audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/x-wav,audio/ogg,audio/webm,audio/x-m4a,.mp3,.m4a,.wav,.ogg,.webm,.aac" required></label>'+
 '<div class="notice">The recording will be publicly playable on the selected poem or journal entry page. Uploading a replacement will replace its previous recording.</div>'+
 '<div class="actions"><button class="primary" type="submit">Upload and publish reading ↗</button></div><p id="status" class="status" role="status" aria-live="polite"></p></form></section>'+
 '<section class="form-card"><h2 class="section-title">Published audio readings</h2><div id="audio-list" class="hint">Loading…</div></section>';
 const kind=$("audio-kind"),select=$("audio-writing"),form=$("audio-form"),holder=$("audio-list");
 const [poemData,journalData,poemAudio,journalAudio]=await Promise.all([api("/api/poems?manage=1"),api("/api/journal?manage=1"),api("/api/poems?audioManage=1"),api("/api/journal?audioManage=1")]);
 const all={poem:poemData.poems,journal:journalData.entries};
 const audios=[...poemAudio.audios.map(x=>({...x,kind:"poem",label:x.poemTitle||"Poem"})),...journalAudio.audios.map(x=>({...x,kind:"journal",label:x.journalTitle||"Journal entry"}))];
 function fillOptions(){const rows=all[kind.value]||[];select.innerHTML='<option value="">Choose a '+(kind.value==="poem"?"poem":"journal entry")+'…</option>'+rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title)+'</option>').join("");}
 kind.addEventListener("change",fillOptions);fillOptions();
 function render(){
  holder.innerHTML=audios.length?audios.map(x=>'<article class="jw-admin-audio-row"><div><h3>'+esc(x.label)+'</h3><small>'+(x.kind==="poem"?"Poem":"Journal")+' · '+esc(x.pathname)+' · '+(Number(x.size)/1024/1024).toFixed(1)+' MB</small><audio controls preload="none" src="'+esc(x.url)+'"></audio></div><div class="row-actions"><button class="delete" data-kind="'+x.kind+'" data-remove-audio="'+esc(x.id)+'">Remove</button></div></article>').join(""):'<p class="hint">No audio readings have been uploaded yet.</p>';
  holder.querySelectorAll("[data-remove-audio]").forEach(b=>b.onclick=async()=>{if(!confirm("Remove this audio reading?"))return;const endpoint=b.dataset.kind==="poem"?"/api/poems":"/api/journal";try{await api(endpoint,{method:"DELETE",body:JSON.stringify({type:"audio",id:b.dataset.removeAudio})});const i=audios.findIndex(x=>x.id===b.dataset.removeAudio&&x.kind===b.dataset.kind);if(i>=0)audios.splice(i,1);render();status("Audio reading removed.")}catch(e){status(e.message,true)}});
 }
 form.onsubmit=async e=>{
  e.preventDefault();const type=kind.value,id=select.value,file=$("audio-file").files[0];if(!id||!file)return;
  if(file.size>25*1024*1024){status("Choose an audio file smaller than 25 MB.",true);return}
  if(!/^audio\//i.test(file.type)){status("Choose a supported audio recording.",true);return}
  status("Uploading audio…");
  try{
   const {upload}=await import("https://esm.sh/@vercel/blob@1.1.1/client");
   const prefix=type==="poem"?"julietwrites-audio/":"julietwrites-journal-audio/";
   const blob=await upload(prefix+file.name,file,{access:"public",handleUploadUrl:"/api/media-upload"});
   status("Saving the recording…");
   const endpoint=type==="poem"?"/api/poems":"/api/journal",field=type==="poem"?"poemId":"journalId";
   const saved=await api(endpoint,{method:"POST",body:JSON.stringify({type:"audio",[field]:id,url:blob.url,pathname:blob.pathname,contentType:blob.contentType||file.type,size:file.size})});
   const writing=all[type].find(x=>x.id===id),existing=audios.findIndex(x=>x.kind===type&&x[type==="poem"?"poemId":"journalId"]===id);
   const item={...saved.audio,kind:type,label:writing?writing.title:(type==="poem"?"Poem":"Journal entry")};
   if(existing>=0)audios.splice(existing,1,item);else audios.unshift(item);
   form.reset();kind.value=type;fillOptions();render();status("Audio reading published. It will now appear on the selected page.");
  }catch(e){status(e.message||"Audio upload failed. Please try again.",true)}
 };
 render();
}

async function website(){
 const keys={homeTitle:"Browser title",siteDescription:"SEO description",homeHeadline:"Homepage headline",poetryHeadline:"Poetry page heading",poetryCopy:"Poetry page introduction",journalHeadline:"Journal page heading",journalCopy:"Journal page introduction",homeCopy:"Homepage introduction",introHeading:"Writer section heading",introCopy:"Writer section text",aboutHeadline:"About page heading",aboutCopy:"About page introduction",aboutStoryHeading:"About story heading",aboutStory1:"About story paragraph 1",aboutStory2:"About story paragraph 2",instagram:"Instagram URL",tiktok:"TikTok URL",writerPhoto:"Homepage portrait image URL",aboutPhoto1:"About gallery image 1 URL",aboutPhoto2:"About gallery image 2 URL",aboutPhoto3:"About gallery image 3 URL",featuredPoemSlug:"Featured poem URL slug"};
 $("page-content").innerHTML=pageIntro("Shape the public pages.","Edit homepage and About-page wording, social links, SEO details and photographs. Leave a field empty to keep the current website wording.")+`<form id="settings-form" class="form-card"><div class="notice">For image fields, first upload a picture in Media library, copy its URL, then paste it into the matching field below. Existing photos remain in place until you save a replacement.</div><div class="form-grid">${Object.entries(keys).map(([k,label])=>`<label class="field ${["homeCopy","introCopy","aboutCopy","aboutStory1","aboutStory2","siteDescription","homeHeadline","introHeading","aboutHeadline","aboutStoryHeading","poetryHeadline","journalHeadline","poetryCopy","journalCopy"].includes(k)?"full":""}"><span>${label}</span>${["homeCopy","introCopy","aboutCopy","aboutStory1","aboutStory2","siteDescription","homeHeadline","introHeading","aboutHeadline","aboutStoryHeading","poetryHeadline","journalHeadline","poetryCopy","journalCopy"].includes(k)?`<textarea id="${k}" rows="3"></textarea>`:`<input id="${k}" ${"type=text"}>`}</label>`).join("")}</div><div class="actions"><button class="primary" type="submit">Save website changes</button><a class="secondary" href="/admin/media.html">Open media library</a></div><p id="status" class="status"></p></form>`;
 const d=await api("/api/site-content");Object.keys(keys).forEach(k=>$(k).value=d.content[k]||"");
 $("settings-form").onsubmit=async e=>{e.preventDefault();status("Saving website settings…");const content={};Object.keys(keys).forEach(k=>content[k]=$(k).value.trim());try{await api("/api/site-content",{method:"PUT",body:JSON.stringify({content})});status("Website settings saved. Refresh the public pages to see the changes.")}catch(e){status(e.message,true)}};
}
(async()=>{try{await api("/api/session");shell();if(page==="dashboard")await dashboard();else if(page==="poems")await writing("poem");else if(page==="audio")await audio();else if(page==="journal")await writing("journal");else if(page==="media")await media();else if(page==="website")await website();else if(page==="readers")await readers()}catch(e){location.href="/admin.html"}})();
