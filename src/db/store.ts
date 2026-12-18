import { seedExercises, seedRoutines } from '../domain/seed'
import type { Backup, Exercise, Routine, Settings, Workout } from '../domain/types'

const DB_NAME='repforge'; export const SCHEMA_VERSION=2
export type Table='exercises'|'routines'|'workouts'|'settings'|'meta'
const tables:Table[]=['exercises','routines','workouts','settings','meta']
let database:Promise<IDBDatabase>|undefined
function request<T>(r:IDBRequest<T>):Promise<T>{return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error ?? new Error('Error de almacenamiento'))})}
export function openDb():Promise<IDBDatabase>{
 if(!database) database=new Promise<IDBDatabase>((resolve,reject)=>{
  const r=indexedDB.open(DB_NAME,SCHEMA_VERSION)
  r.onupgradeneeded=()=>{const db=r.result;for(const t of tables)if(!db.objectStoreNames.contains(t))db.createObjectStore(t,{keyPath:'id'})}
  r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();database=undefined};resolve(r.result)}
  r.onerror=()=>reject(r.error ?? new Error('No se pudo abrir IndexedDB'))
  r.onblocked=()=>reject(new Error('Cierra otras pestañas para actualizar los datos'))
 }).catch(e=>{database=undefined;throw e})
 return database!
}
export async function all<T>(table:Table):Promise<T[]>{const db=await openDb();return request(db.transaction(table).objectStore(table).getAll()) as Promise<T[]>}
export async function get<T>(table:Table,id:string):Promise<T|undefined>{const db=await openDb();return request(db.transaction(table).objectStore(table).get(id)) as Promise<T|undefined>}
async function write(table:Table,operation:(store:IDBObjectStore)=>void):Promise<void>{const db=await openDb();await new Promise<void>((resolve,reject)=>{const tx=db.transaction(table,'readwrite');operation(tx.objectStore(table));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error??new Error('Error al guardar'));tx.onabort=()=>reject(tx.error??new Error('Escritura cancelada'))})}
export async function put<T extends {id:string}>(table:Table,value:T):Promise<void>{await write(table,store=>{store.put(value)})}
export async function remove(table:Table,id:string):Promise<void>{await write(table,store=>{store.delete(id)})}
let initialization:Promise<void>|undefined
async function seedDb():Promise<void>{
 const seeded=await get<{id:string}>('meta','seeded');if(seeded)return
 const db=await openDb();const exercises=seedExercises(),routines=seedRoutines(exercises)
 await new Promise<void>((resolve,reject)=>{const tx=db.transaction(['exercises','routines','settings','meta'],'readwrite');const ex=tx.objectStore('exercises'),ro=tx.objectStore('routines'),se=tx.objectStore('settings');const exCount=ex.count(),roCount=ro.count(),currentSettings=se.get('main');let checked=0;const finish=()=>{if(++checked!==3)return;if(exCount.result===0&&roCount.result===0){for(const e of exercises)ex.put(e);for(const r of routines)ro.put(r)}if(!currentSettings.result)se.put({id:'main',unit:'kg',theme:'dark',defaultRest:120} satisfies Settings);tx.objectStore('meta').put({id:'seeded',at:Date.now()})};exCount.onsuccess=finish;roCount.onsuccess=finish;currentSettings.onsuccess=finish;tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??new Error('Inicialización cancelada'))})
}
export function initDb():Promise<void>{return initialization??=(seedDb().catch(e=>{initialization=undefined;throw e}))}
export async function exportData():Promise<Backup>{return {schemaVersion:SCHEMA_VERSION,exportedAt:new Date().toISOString(),exercises:await all<Exercise>('exercises'),routines:await all<Routine>('routines'),workouts:await all<Workout>('workouts'),settings:await all<Settings>('settings')}}
export function validateBackup(value:unknown):Backup{
 if(!value||typeof value!=='object')throw new Error('El archivo no contiene un respaldo válido')
 const b=value as Partial<Backup>
 if(b.schemaVersion!==SCHEMA_VERSION)throw new Error('Versión del respaldo no compatible')
 const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
 const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)
 const nonnegative=(x:unknown)=>finite(x)&&x>=0
 const optionalNumber=(x:unknown)=>x===null||nonnegative(x)
 const text=(x:unknown)=>typeof x==='string'
 const unique=(items:{id:string}[])=>new Set(items.map(x=>x.id)).size===items.length
 const list=(x:unknown):x is {id:string}[]=>Array.isArray(x)&&x.every(item=>obj(item)&&text(item.id)&&item.id.length>0)&&unique(x)
 for(const key of ['exercises','routines','workouts','settings'] as const)if(!list(b[key]))throw new Error(`Datos inválidos o identificadores duplicados: ${key}`)
 const validSet=(s:unknown)=>obj(s)&&text(s.id)&&s.id.length>0&&['calentamiento','aproximacion','efectiva','fallo','drop','rest_pause'].includes(String(s.type))&&typeof s.completed==='boolean'&&optionalNumber(s.weight)&&optionalNumber(s.reps)&&optionalNumber(s.rir)&&optionalNumber(s.rpe)&&optionalNumber(s.restSeconds)&&optionalNumber(s.quality)&&text(s.notes)
 if(!b.exercises!.every(e=>text(e.name)&&text(e.primary)&&Array.isArray(e.secondary)&&e.secondary.every(text)&&nonnegative(e.increment)&&text(e.weightMode)&&text(e.equipment)&&typeof e.favorite==='boolean'&&typeof e.archived==='boolean'))throw new Error('Ejercicios inválidos')
 if(!b.routines!.every(r=>text(r.name)&&typeof r.heavyDuty==='boolean'&&typeof r.archived==='boolean'&&list(r.exercises)&&r.exercises.every(x=>text(x.exerciseId)&&nonnegative(x.targetSets)&&nonnegative(x.repMin)&&nonnegative(x.repMax)&&nonnegative(x.targetRir)&&nonnegative(x.restSeconds))))throw new Error('Rutinas inválidas')
 if(!b.workouts!.every(w=>text(w.name)&&finite(w.startedAt)&&['active','done'].includes(w.status)&&text(w.notes)&&list(w.exercises)&&w.exercises.every(x=>text(x.exerciseId)&&text(x.name)&&text(x.primary)&&Array.isArray(x.secondary)&&x.secondary.every(text)&&text(x.weightMode)&&text(x.equipment)&&nonnegative(x.increment)&&nonnegative(x.targetMin)&&nonnegative(x.targetMax)&&nonnegative(x.targetRir)&&nonnegative(x.restSeconds)&&list(x.sets)&&x.sets.every(validSet))))throw new Error('Entrenamientos inválidos')
 if(b.workouts!.filter(w=>w.status==='active').length>1)throw new Error('El respaldo contiene más de un entrenamiento activo')
 if(b.settings!.length!==1||!b.settings!.every(s=>s.id==='main'&&['kg','lb'].includes(s.unit)&&['dark','light'].includes(s.theme)&&nonnegative(s.defaultRest)))throw new Error('Ajustes inválidos')
 return b as Backup
}
export async function importData(input:unknown,mode:'merge'|'replace'):Promise<{before:Backup;imported:number}>{
 const b=validateBackup(input),before=await exportData(),db=await openDb()
 const existingActive=before.workouts.find(w=>w.status==='active'),incomingActive=b.workouts.find(w=>w.status==='active')
 if(mode==='merge'&&existingActive&&incomingActive&&existingActive.id!==incomingActive.id)throw new Error('Termina o descarta el entrenamiento activo antes de fusionar otro')
 let imported=0
 await new Promise<void>((resolve,reject)=>{const tx=db.transaction(['exercises','routines','workouts','settings'],'readwrite');for(const key of ['exercises','routines','workouts','settings'] as const){const store=tx.objectStore(key);if(mode==='replace'){store.clear();for(const item of b[key]){store.put(item);if(key!=='settings')imported++}}else for(const item of b[key]){const lookup=store.get(item.id);lookup.onsuccess=()=>{if(lookup.result===undefined){store.add(item);if(key!=='settings')imported++}}}}tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??new Error('Importación cancelada'))})
 return {before,imported}
}
export async function requestPersistence():Promise<boolean>{return !!(navigator.storage?.persist && await navigator.storage.persist())}
