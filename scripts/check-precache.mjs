import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
const root=new URL('../dist/',import.meta.url)
async function list(dir=''){const names=await readdir(new URL(dir,root),{withFileTypes:true});const out=[];for(const n of names){const path=join(dir,n.name);if(n.isDirectory())out.push(...await list(path));else if(n.name!=='sw.js')out.push('/'+path.replaceAll('\\','/'))}return out}
const script=await readFile(new URL('sw.js',root),'utf8'),match=script.match(/const ASSETS=(\[.*?\]);self\.addEventListener/)
assert.ok(match,'Falta la lista de precaché')
const actual=JSON.parse(match[1]),expected=await list()
assert.deepEqual([...actual].sort(),expected.sort(),'Faltan recursos de producción en el precaché')
const manifest=JSON.parse(await readFile(new URL('manifest.webmanifest',root),'utf8'))
assert.equal(manifest.display,'standalone')
assert.equal(manifest.id,'/')
assert.equal(manifest.start_url,'/')
assert.equal(manifest.scope,'/')
assert.ok(manifest.name||manifest.short_name)
for(const size of [192,512]){
 const icon=manifest.icons.find(x=>x.sizes===`${size}x${size}`&&x.type==='image/png')
 assert.ok(icon,`Falta el icono PNG de ${size} px`)
 const bytes=await readFile(new URL(icon.src.slice(1),root))
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',`PNG inválido: ${icon.src}`)
 assert.equal(bytes.readUInt32BE(16),size,`Ancho incorrecto: ${icon.src}`)
 assert.equal(bytes.readUInt32BE(20),size,`Alto incorrecto: ${icon.src}`)
}
console.log(`Precaché completo: ${actual.length} recursos; manifiesto PWA válido`)
