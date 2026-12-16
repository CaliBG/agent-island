const CACHE='aisland-mobile-v21';
// The first page load happens before the worker controls the page.
// The web build fills this list with the exact JS and CSS filenames.
const BUILD_ASSETS = ["./assets/index-BkWOpaMF.css","./assets/index-D1xBLeGf.js","./assets/jsQR-D_z6JZcX.js","./assets/web-DHZaGnWa.js","./assets/web-EyasNXpK.js"];
const EXAMPLE_ICONS = ['./agents/codex.png','./agents/dark/codex.png','./agents/workbuddy.png'];

// CSS mask requests for the wordmark can carry a different Origin than precaching.
const STATIC_URLS = new Set([...BUILD_ASSETS,...EXAMPLE_ICONS,'./wordmark.svg'].map(path=>new URL(path,self.registration.scope).href));

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(['./','./icon.svg','./wordmark.svg','./manifest.webmanifest',...BUILD_ASSETS]);
    // A missing optional logo must not prevent a working shell from installing.
    await Promise.allSettled(EXAMPLE_ICONS.map(icon=>cache.add(icon)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('aisland-mobile-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==location.origin||
     !url.href.startsWith(self.registration.scope)||request.headers.has('Authorization')||url.search)return;
  event.respondWith((async()=>{
    try{
      const response=await fetch(request);
      if(response.ok&&response.status!==206){
        const copy=response.clone();
        event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)).catch(()=>{}));
      }
      return response;
    }catch(error){
      const cache=await caches.open(CACHE);
      // Module and stylesheet requests may vary by Origin. Only the bundled,
      // same-origin public assets have identical bytes for every request.
      const cached=await cache.match(request,{ignoreVary:STATIC_URLS.has(url.href)});
      if(cached)return cached;
      if(url.href===new URL('index.html',self.registration.scope).href){
        const home=await cache.match('./');
        if(home)return home;
      }
      throw error;
    }
  })());
});
