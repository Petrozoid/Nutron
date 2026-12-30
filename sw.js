const CACHE='nutron-v12';
const ASSETS=['./','./index.html','./styles.css','./extras.css','./app.js','./jsQR.js','./manifest.webmanifest','./nutron-logo.png','./nutron-icon.png'];
self.addEventListener('install',event=>event.waitUntil(Promise.all([caches.open(CACHE).then(cache=>cache.addAll(ASSETS)),self.skipWaiting()])));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('nutron-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    try {const response=await fetch(event.request,{cache:'no-store'});if(response.ok){const cache=await caches.open(CACHE);cache.put(event.request,response.clone());}return response;}
    catch {const cached=await caches.match(event.request);return cached||Response.error();}
  })());
});
