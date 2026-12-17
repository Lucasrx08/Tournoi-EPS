const CACHE='tournoi-eps-v248-20261217';
const ASSETS=['./','./index.html','./style.css','./gaming.css','./app.js','./formula-guide.js','./pools.js','./rosters.js','./engine.js','./elimination.js','./planning.js','./controls.js','./rackets.js','./fonts/outfit-variable.ttf','./fonts/barlow-condensed-bold.ttf','./exchange.js','./report.js','./storage.js','./report-font.js','./vendor/pako-inflate.min.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./icon.svg?v=220','./icon-192.png?v=220','./icon-512.png?v=220','./audio/start.mp3','./audio/end.mp3','./audio/match-end.mp3','./audio/alert30.mp3','./audio/alert60.mp3','./audio/chime-start.mp3','./audio/chime-end.mp3','./audio/chime-alert.mp3','./audio/silence.mp3','./images/activity-handball.webp','./images/activity-badminton.webp','./images/activity-ultimate.webp','./images/activity-basket.webp','./images/activity-volley.webp','./images/activity-futsal.webp','./images/activity-table.webp','./images/activity-rugby.webp','./images/activity-football.webp','./images/activity-custom.webp'];
// Download a complete release before taking over from the previous worker.
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.location.href),{cache:'reload'})));
 await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 const keys=await caches.keys();
 await Promise.all(keys.filter(key=>/^tournoi-eps-v\d+-\d+$/.test(key)&&key!==CACHE).map(key=>caches.delete(key)));
})()));

self.addEventListener('message',event=>{
 if(event.data==='release')event.source?.postMessage({type:'release',cache:CACHE});
});

const assets=new Set(ASSETS.map(path=>new URL(path,self.location.href).href));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 if(!assets.has(request.url)&&request.mode!=='navigate')return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const cached=await cache.match(request);
  if(cached)return cached;
  try{return await fetch(request);}
  catch(error){
   if(request.mode==='navigate')return (await cache.match('./index.html'))??Response.error();
   throw error;
  }
 })());
});
