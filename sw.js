/* Bump VERSION for every release that changes ANY precached file. */
const VERSION='2.1.0-private';
const SCOPE=new URL(self.registration.scope);
const PREFIX='quality-v2:'+SCOPE.pathname+':';
const CACHE=PREFIX+VERSION;
const PATHS=['./','index.html','style.css','bank-import.js','bootstrap.js','core.js','app.js','manifest.webmanifest','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png'];
const URLS=PATHS.map(p=>new URL(p,SCOPE).href);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(URLS.map(u=>new Request(u,{cache:'reload'})))));
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
  if(request.mode==='navigate'){
    event.respondWith(caches.open(CACHE).then(async c=>(await c.match(new URL('index.html',SCOPE).href))||(await fetch(request))));return;
  }
  if(URLS.includes(url.href))event.respondWith(caches.open(CACHE).then(async c=>(await c.match(request))||(await fetch(request))));
});
