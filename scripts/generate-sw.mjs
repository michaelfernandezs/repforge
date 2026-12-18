import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const root=new URL('../dist/',import.meta.url)
async function list(dir=''){const names=await readdir(new URL(dir,root),{withFileTypes:true});const out=[];for(const n of names){const path=join(dir,n.name);if(n.isDirectory())out.push(...await list(path));else if(n.name!=='sw.js')out.push('/'+path.replaceAll('\\','/'))}return out}
const assets=await list()
const version=Date.now().toString(36)
// Vite sirve recursos con Vary: Origin; el precaché no lleva Origin y los módulos sí.
// Ignorar Vary al consultar este caché permite reutilizar el mismo recurso offline.
const script=`const CACHE='repforge-${version}';const ASSETS=${JSON.stringify(assets)};self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)))});self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('repforge-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreVary:true}).then(hit=>hit||fetch(e.request).catch(()=>e.request.mode==='navigate'?c.match('/index.html',{ignoreVary:true}):Response.error()))))})`
await writeFile(new URL('sw.js',root),script)
console.log('Service worker: '+assets.length+' recursos en precaché')
