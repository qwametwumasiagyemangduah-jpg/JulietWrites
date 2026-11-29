const CACHE='julietwrites-shell-v5';
const SHELL=['/','/app.html','/app.css','/app.js','/styles.css','/script.js','/manifest.webmanifest','/file_00000000071882438b394cce63331488.png'];

self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));

self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
 const url=new URL(req.url);

 // Let dynamic content endpoints and routed poem/journal pages use normal HTTP.
 if(url.pathname.startsWith('/api/')||url.pathname==='/poems'||url.pathname.startsWith('/poem/')||url.pathname==='/journal'||url.pathname==='/sitemap.xml')return;

 // HTML navigations always use fresh network content and are never cached.
 if(req.mode==='navigate'){
   e.respondWith(fetch(new Request(req,{cache:'no-store'})).catch(()=>caches.match('/')));
   return;
 }

 // Styles and scripts should not be stale after a deployment.
 if(req.destination==='script'||req.destination==='style'||/\.(?:js|css)(?:\?|$)/i.test(url.pathname+url.search)){
   e.respondWith(fetch(new Request(req,{cache:'no-store'})).catch(()=>caches.match(req)));
   return;
 }

 e.respondWith(fetch(req).then(r=>{
   if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
   return r;
 }).catch(()=>caches.match(req)));
});
