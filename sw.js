// Network first, so a new upload shows at once; the saved copy is used when there is no connection.
const C='sheet-stock-33b9258c',F=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','favicon-32.png','apple-touch-icon.png'];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('sheet-stock-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
// Other apps on the same address keep their own caches: only names starting with sheet-stock- are ever touched.
// On a weak signal the saved copy answers after 2.5 seconds; the new one is stored for next time.
addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 const saved=()=>caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?c.match('./'):null)));
 const net=fetch(e.request.mode==='navigate'?new Request(e.request.url,{cache:'no-cache'}):e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r});e.waitUntil(net.catch(()=>{}));
 e.respondWith(Promise.race([net,new Promise(ok=>setTimeout(ok,2500))]).catch(()=>null).then(r=>r||saved().then(c=>c||net)))});
