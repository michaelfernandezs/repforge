import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const origin='http://127.0.0.1:4178'
const resultsDirectory=fileURLToPath(new URL('../test-results/',import.meta.url))
async function server(){
 const child=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--configLoader','runner','--host','127.0.0.1','--port','4178'],{cwd:fileURLToPath(new URL('../',import.meta.url)),stdio:'pipe'})
 let log='';child.stderr.on('data',x=>log+=x);child.stdout.on('data',x=>log+=x)
 child.on('error',e=>log+=e.message)
 const closed=new Promise(resolve=>child.on('close',resolve))
 for(let i=0;i<40;i++){if(child.exitCode!==null||child.signalCode!==null){await closed;throw new Error(`No se pudo iniciar el servidor (salida ${child.exitCode??child.signalCode}): ${log||'sin salida capturada'}`)}try{const response=await fetch(origin);if(response.ok)return child}catch{}await new Promise(r=>setTimeout(r,150))}
 child.kill();throw new Error(`El servidor de producción no respondió: ${log}`)
}
async function waitForSavedPosition(page,exerciseName,setNumber,weight,reps){
 await page.waitForFunction(async({exerciseName,setNumber,weight,reps})=>{
  const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('repforge');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
  try{
   const workouts=await new Promise((resolve,reject)=>{const request=db.transaction('workouts').objectStore('workouts').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
   const workout=workouts.find(w=>w.status==='active'),exercise=workout?.exercises.find(e=>e.id===workout.activeExerciseId),set=exercise?.sets[setNumber-1]
   return exercise?.name===exerciseName&&workout.activeSetId===set?.id&&(weight===undefined||set.weight===weight)&&(reps===undefined||set.reps===reps)
  }finally{db.close()}
 },{exerciseName,setNumber,weight,reps})
}
async function readActiveWorkout(page){
 return page.evaluate(async()=>{
  const database=await new Promise((resolve,reject)=>{const request=indexedDB.open('repforge');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
  try{
   const workouts=await new Promise((resolve,reject)=>{const request=database.transaction('workouts').objectStore('workouts').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
   return {databaseVersion:database.version,activeWorkout:workouts.find(workout=>workout.status==='active')??null,workoutSummaries:workouts.map(workout=>({id:workout.id,status:workout.status,updatedAt:workout.updatedAt}))}
  }finally{database.close()}
 })
}
async function readServiceWorker(context,page){
 const contextWorkers=context.serviceWorkers().map(worker=>({url:worker.url()}))
 let pageState
 try{pageState=await page.evaluate(async()=>{
  const registration=await navigator.serviceWorker?.getRegistration()
  const describe=worker=>worker?{scriptURL:worker.scriptURL,state:worker.state}:null
  return {url:location.href,online:navigator.onLine,controller:describe(navigator.serviceWorker?.controller),registration:registration?{scope:registration.scope,active:describe(registration.active),waiting:describe(registration.waiting),installing:describe(registration.installing)}:null,cacheNames:await caches.keys()}
 })}catch(error){pageState={captureError:String(error)}}
 return {contextWorkers,pageState}
}
async function reloadWithDiagnostics(page,label,diagnostics){
 diagnostics.lastReload={label,phase:'antes',url:page.url(),at:new Date().toISOString()}
 console.log(`[e2e] Antes de recargar: ${label} · ${page.url()}`)
 diagnostics.beforeReload={
  activeWorkout:await readActiveWorkout(page).catch(error=>({captureError:String(error)})),
  serviceWorker:await readServiceWorker(page.context(),page).catch(error=>({captureError:String(error)}))
 }
 try{
  await page.reload()
  diagnostics.lastReload={label,phase:'navegación completada',url:page.url(),at:new Date().toISOString()}
  console.log(`[e2e] Después de recargar: ${label} · ${page.url()} · esperando recuperación de la interfaz`)
 }catch(error){
  diagnostics.lastReload={label,phase:'recarga fallida',url:page.url(),at:new Date().toISOString()}
  console.error(`[e2e] Falló la recarga: ${label} · ${error}`)
  throw error
 }
}
async function saveFailureArtifacts(context,page,diagnostics,error,tracingStarted){
 const directory=join(resultsDirectory,`e2e-${new Date().toISOString().replace(/[:.]/g,'-')}`)
 await mkdir(directory,{recursive:true})
 const problems=[]
 const capture=async(name,action)=>{try{await action()}catch(cause){problems.push(`${name}: ${cause}`)}}
 const captureJson=async(name,read)=>{
  let value
  try{value=await read()}catch(cause){value={captureError:String(cause)};problems.push(`${name}: ${cause}`)}
  await capture(name,()=>writeFile(join(directory,name),JSON.stringify(value,null,2)))
 }
 await capture('screenshot.png',()=>page.screenshot({path:join(directory,'screenshot.png'),fullPage:true}))
 await capture('page.html',async()=>writeFile(join(directory,'page.html'),await page.content()))
 await capture('url.txt',()=>writeFile(join(directory,'url.txt'),page.url()+'\n'))
 await captureJson('console-errors.json',async()=>diagnostics.consoleErrors)
 await captureJson('failure.json',async()=>({error:String(error),stack:error?.stack,lastReload:diagnostics.lastReload,at:new Date().toISOString()}))
 await captureJson('active-workout.json',async()=>({beforeReload:diagnostics.beforeReload?.activeWorkout,afterFailure:await readActiveWorkout(page).catch(cause=>({captureError:String(cause)}))}))
 await captureJson('service-worker.json',async()=>({beforeReload:diagnostics.beforeReload?.serviceWorker,afterFailure:await readServiceWorker(context,page)}))
 if(tracingStarted)await capture('trace.zip',()=>context.tracing.stop({path:join(directory,'trace.zip')}))
 if(problems.length)await capture('diagnostic-errors.txt',()=>writeFile(join(directory,'diagnostic-errors.txt'),problems.join('\n')+'\n'))
 console.error(`[e2e] Diagnósticos guardados en ${directory}`)
}
test('flujo completo y funcionamiento offline sobre build de producción',async()=>{
 const process=await server();let browser,context,page,tracingStarted=false
 const diagnostics={consoleErrors:[],lastReload:null,beforeReload:null}
 try{
  browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']})
  context=await browser.newContext({serviceWorkers:'allow',acceptDownloads:true});page=await context.newPage();const external=[]
  page.on('console',message=>{if(message.type()==='error')diagnostics.consoleErrors.push({at:new Date().toISOString(),type:'console',text:message.text(),location:message.location()})})
  page.on('pageerror',error=>diagnostics.consoleErrors.push({at:new Date().toISOString(),type:'pageerror',text:String(error),stack:error.stack}))
  page.on('request',request=>{if(new URL(request.url()).origin!==origin)external.push(request.url())})
  page.on('dialog',d=>void d.accept(d.type()==='prompt'?'Rutina de prueba':undefined))
  await context.tracing.start({screenshots:true,snapshots:true,sources:true});tracingStarted=true
  await page.goto(origin);await page.getByRole('heading',{name:'Hoy, a por ello'}).waitFor()
  await page.getByRole('link',{name:'Rutinas'}).click();await page.getByRole('button',{name:'+ Nueva rutina'}).click()
  await page.getByLabel('Ejercicio para rutina').selectOption({label:'Press de banca'});await page.getByRole('button',{name:'Añadir'}).click()
  await page.getByLabel('Ejercicio para rutina').selectOption({label:'Sentadilla'});await page.getByRole('button',{name:'Añadir'}).click()
  await page.getByRole('link',{name:'Entrenar'}).click();await page.locator('.card').filter({hasText:'Rutina de prueba'}).getByRole('button',{name:/Comenzar entrenamiento|Iniciar/}).click()
  assert.equal(await page.getByLabel('Press de banca serie 1 peso').inputValue(),'');assert.equal(await page.getByLabel('Press de banca serie 1 repeticiones').inputValue(),'')
  assert.equal(await page.getByLabel('Completar Press de banca serie 1').isDisabled(),true)
  await page.getByLabel('Press de banca serie 1 repeticiones').fill('8.5');assert.equal(await page.getByLabel('Completar Press de banca serie 1').isDisabled(),true)
  await page.getByLabel('Press de banca serie 1 peso').fill('70');await page.getByLabel('Press de banca serie 1 repeticiones').fill('10');await page.getByLabel('Completar Press de banca serie 1').click()
  assert.equal(await page.getByLabel('Press de banca serie 2 peso').inputValue(),'70');assert.equal(await page.getByLabel('Press de banca serie 2 repeticiones').inputValue(),'10');await page.getByRole('timer').waitFor()
  await page.getByRole('button',{name:/Saltar ejercicio/}).click();assert.equal(await page.getByLabel('Sentadilla serie 1 peso').inputValue(),'');await page.getByRole('button',{name:/Anterior/}).click();assert.equal(await page.getByLabel('Press de banca serie 2 peso').inputValue(),'70')
  await waitForSavedPosition(page,'Press de banca',2,70,10)
  await reloadWithDiagnostics(page,'online · Press de banca serie 2',diagnostics);await page.getByLabel('Press de banca serie 2 peso').waitFor({state:'visible'});assert.equal(await page.getByRole('button',{name:'Serie 2',exact:true}).getAttribute('aria-pressed'),'true')
  await page.getByRole('button',{name:'Serie 1 ✓',exact:true}).click();await waitForSavedPosition(page,'Press de banca',1,70,10);await reloadWithDiagnostics(page,'online · Press de banca serie 1 confirmada',diagnostics);await page.getByLabel('Press de banca serie 1 peso').waitFor({state:'visible'});assert.equal(await page.getByRole('button',{name:'Serie 1 ✓',exact:true}).getAttribute('aria-pressed'),'true');await page.getByRole('button',{name:'Serie 2',exact:true}).click()
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))})
  await waitForSavedPosition(page,'Press de banca',2,70,10)
  await context.setOffline(true);await reloadWithDiagnostics(page,'offline · Press de banca serie 2',diagnostics);await page.getByLabel('Press de banca serie 2 repeticiones').waitFor({state:'visible'});assert.equal(await page.getByRole('button',{name:'Serie 2',exact:true}).getAttribute('aria-pressed'),'true')
  await page.getByRole('button',{name:/Saltar ejercicio/}).click();await waitForSavedPosition(page,'Sentadilla',1);await reloadWithDiagnostics(page,'offline · Sentadilla serie 1',diagnostics);await page.getByLabel('Sentadilla serie 1 repeticiones').waitFor({state:'visible'});assert.equal(await page.getByRole('button',{name:'Serie 1',exact:true}).getAttribute('aria-pressed'),'true')
  await page.getByRole('button',{name:/Anterior/}).click();await page.getByLabel('Press de banca serie 2 peso').waitFor({state:'visible'});await page.getByLabel('Press de banca serie 2 peso').fill('72');await page.getByLabel('Press de banca serie 2 repeticiones').fill('11');await waitForSavedPosition(page,'Press de banca',2,72,11)
  await reloadWithDiagnostics(page,'offline · Press de banca serie 2 editada',diagnostics);await page.getByLabel('Press de banca serie 2 repeticiones').waitFor({state:'visible'});assert.equal(await page.getByRole('button',{name:'Serie 2',exact:true}).getAttribute('aria-pressed'),'true');assert.equal(await page.getByLabel('Press de banca serie 2 peso').inputValue(),'72');assert.equal(await page.getByLabel('Press de banca serie 2 repeticiones').inputValue(),'11')
  const historyEntry=page.locator('.card').filter({has:page.locator('strong').filter({hasText:/^Rutina de prueba$/})})
  const historyName=historyEntry.locator('strong').filter({hasText:/^Rutina de prueba$/})
  await page.getByRole('button',{name:'Finalizar entrenamiento'}).click();await page.getByRole('button',{name:'Historial'}).click();await historyName.waitFor({state:'visible'})
  await historyEntry.getByRole('link',{name:'Editar',exact:true}).click();await page.getByRole('button',{name:'Serie 1 ✓',exact:true}).click();await page.getByLabel('Press de banca serie 1 repeticiones').fill('12');await page.getByRole('button',{name:'Guardar cambios'}).click()
  await page.getByRole('button',{name:'Estadísticas'}).click();await page.getByRole('combobox',{name:'Ejercicio'}).selectOption({label:'Press de banca'});await page.getByText('Mayor carga comparable',{exact:true}).waitFor({state:'visible'})
  await page.getByRole('link',{name:'Ajustes'}).click();const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Exportar JSON'}).click();const download=await downloadPromise;const path=await download.path();assert.ok(path)
  await page.getByLabel('Archivo de respaldo').setInputFiles(path);await page.getByText('Vista previa',{exact:true}).waitFor({state:'visible'});await page.getByRole('button',{name:'Fusionar'}).click()
  await context.setOffline(false)
  const sw=await page.evaluate(async()=>!!(await navigator.serviceWorker.ready).active);assert.ok(sw)
  const swPath=new URL('../dist/sw.js',import.meta.url),original=await readFile(swPath,'utf8');try{await writeFile(swPath,original.replace(/repforge-[a-z0-9]+/,`repforge-e2e${Date.now()}`));await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()});await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting);await page.getByRole('button',{name:'Actualizar'}).click();await page.getByRole('link',{name:'Progreso'}).click();await page.getByRole('button',{name:'Historial'}).click();await historyName.waitFor({state:'visible'})}finally{await writeFile(swPath,original)}
  assert.deepEqual(external,[],'La aplicación hizo solicitudes externas')
 }catch(error){
  if(context&&page){try{await saveFailureArtifacts(context,page,diagnostics,error,tracingStarted)}catch(cause){console.error(`[e2e] No se pudieron guardar todos los diagnósticos: ${cause}`)}tracingStarted=false}
  throw error
 }finally{
  if(tracingStarted&&context)await context.tracing.stop().catch(()=>{})
  if(context)await context.close().catch(()=>{})
  if(browser)await browser.close().catch(()=>{})
  process.kill()
 }
})
