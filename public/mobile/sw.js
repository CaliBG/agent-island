const CACHE='aisland-mobile-v27';
const LAUNCH_ICONS = ['./icon.svg?v=22','./icon-192.png?v=22','./icon-512.png?v=22'];
const ICON_URLS = new Set(LAUNCH_ICONS.map(path=>new URL(path,self.registration.scope).href));
// The first page load happens before the worker controls the page.
// The web build fills this list with the exact JS, CSS and loader filenames.
const BUILD_ASSETS = ["./assets/aisland-diagonal-B_-eVoMx.png","./assets/index-CN755_rJ.js","./assets/index-DxQYEaoQ.css","./assets/jsQR-DksU95be.js","./assets/web-C9nywiY1.js","./assets/web-Wi3ZNB6H.js"];
const EXAMPLE_ICONS = ['./agents/codex.png','./agents/dark/codex.png','./agents/workbuddy.png'];

// CSS mask requests for the wordmark can carry a different Origin than precaching.
const STATIC_URLS = new Set([...BUILD_ASSETS,...LAUNCH_ICONS,...EXAMPLE_ICONS,'./wordmark.svg'].map(path=>new URL(path,self.registration.scope).href));

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(['./','./icon.svg','./wordmark.svg','./manifest.webmanifest',...LAUNCH_ICONS,...BUILD_ASSETS]);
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
     !url.href.startsWith(self.registration.scope)||request.headers.has('Authorization')||(url.search&&!ICON_URLS.has(url.href)))return;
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
