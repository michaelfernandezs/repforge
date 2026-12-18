import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../useData'
import { adaptNextSet, canConfirmSet, parseReps, parseWeight, planExercise } from '../domain/coach'
import { toKg, toLb } from '../domain/metrics'
import { adjustTimer, pauseTimer, restartTimer, resumeTimer, startTimer, timeLeft } from '../domain/timer'
import { downloadBackup } from '../db/download'
import { makeSet, uid, type Exercise, type Routine, type Workout, type WorkoutExercise, type WorkoutSet } from '../domain/types'

const date=(n:number)=>new Date(n).toLocaleDateString('es-MX',{day:'numeric',month:'short'})
const showWeight=(weight:number|null,unit:'kg'|'lb')=>weight===null?'':String(Number((unit==='lb'?toLb(weight):weight).toFixed(2)))
const validNumber=(value:string)=>{const n=Number(value);return value.trim()===''||!Number.isFinite(n)||n<0?null:n}
const boundedNumber=(value:string,min:number,max:number,integer=false)=>{const n=validNumber(value);return n!==null&&n>=min&&n<=max&&(!integer||Number.isSafeInteger(n))?n:null}
const needsWeight=(ex:WorkoutExercise)=>ex.weightMode!=='ninguno'

function snapshot(e:Exercise,config?:{targetSets:number;repMin:number;repMax:number;targetRir:number;restSeconds:number;order:number;increment?:number;supersetId?:string},heavyDuty=false):WorkoutExercise{
 const count=Math.max(1,Math.floor(config?.targetSets??3))
 return {id:uid(),exerciseId:e.id,name:e.name,primary:e.primary,secondary:e.secondary,weightMode:e.weightMode,equipment:e.equipment,increment:config?.increment??e.increment,barWeight:e.barWeight,supersetId:config?.supersetId,targetMin:config?.repMin??8,targetMax:config?.repMax??12,targetRir:config?.targetRir??2,restSeconds:config?.restSeconds??120,order:config?.order??0,sets:Array.from({length:count},(_,i)=>makeSet(heavyDuty?(i===count-1?'fallo':'aproximacion'):'efectiva'))}
}
function clock(ms:number){const s=Math.ceil(Math.max(0,ms)/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function WeightField({label,weight,unit,onChange}:{label:string;weight:number|null;unit:'kg'|'lb';onChange:(value:string)=>void}){
 const [draft,setDraft]=useState<string|null>(null)
 return <input aria-label={label} className="field coach-input" type="text" inputMode="decimal" value={draft??showWeight(weight,unit)} onFocus={e=>setDraft(e.currentTarget.value)} onChange={e=>{const value=e.currentTarget.value;setDraft(value);onChange(value.replace(',','.'))}} onBlur={()=>setDraft(null)}/>
}
function RepsField({label,reps,onChange}:{label:string;reps:number|null;onChange:(value:string)=>void}){
 const [draft,setDraft]=useState<string|null>(null)
 return <input aria-label={label} className="field coach-input" type="text" inputMode="numeric" pattern="[0-9]*" value={draft??(reps??'')} onFocus={e=>setDraft(e.currentTarget.value)} onChange={e=>{setDraft(e.currentTarget.value);onChange(e.currentTarget.value)}} onBlur={()=>setDraft(null)}/>
}
function beep(){try{const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);osc.frequency.value=880;gain.gain.value=.08;osc.start();osc.stop(ctx.currentTime+.25);osc.onended=()=>void ctx.close()}catch{/* sonido opcional */}if(navigator.vibrate)navigator.vibrate([150,80,150])}

export default function WorkoutPage(){
 const data=useData(),navigate=useNavigate(),[params]=useSearchParams()
 const [now,setNow]=useState(Date.now()),[addExercise,setAddExercise]=useState(''),[wake,setWake]=useState<WakeLockSentinel|null>(null),[alerted,setAlerted]=useState(false),[busy,setBusy]=useState(false)
 const actionInProgress=useRef(false)
 const edit=params.get('edit')
 const workout=edit?data.workouts.find(w=>w.id===edit):data.workouts.find(w=>w.status==='active')
 const historical=workout?.status==='done'
 const ordered=workout?.exercises.slice().sort((a,b)=>a.order-b.order)??[]
 const fallback=ordered.find(e=>e.sets.some(s=>!s.completed))??ordered[0]
 const exercise=ordered.find(e=>e.id===workout?.activeExerciseId)??fallback
 const exerciseIndex=ordered.findIndex(e=>e.id===exercise?.id)
 const currentSet=exercise?.sets.find(s=>s.id===workout?.activeSetId)??exercise?.sets.find(s=>!s.completed)??exercise?.sets.at(-1)
 const setIndex=exercise?.sets.findIndex(s=>s.id===currentSet?.id)??-1
 const history=workout?data.workouts.filter(w=>w.id!==workout.id):[]
 const plan=exercise?planExercise(exercise,history):undefined
 const completed=ordered.reduce((sum,e)=>sum+e.sets.filter(s=>s.completed).length,0)
 const total=ordered.reduce((sum,e)=>sum+e.sets.length,0)
 const timer=workout?.timer,remaining=timer?timeLeft(timer,now):0

 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[])
 useEffect(()=>{if(!timer||timer.paused||remaining>0){setAlerted(false);return}if(!alerted){beep();setAlerted(true)}},[remaining,timer?.paused,alerted])
 useEffect(()=>{if(!workout||historical||!('wakeLock'in navigator))return;let cancelled=false;navigator.wakeLock.request('screen').then(lock=>{if(cancelled)void lock.release();else setWake(lock)}).catch(()=>{});return()=>{cancelled=true;setWake(null)}},[workout?.id,historical])
 useEffect(()=>()=>{void wake?.release()},[wake])

 const save=(change:(w:Workout)=>Workout)=>{if(workout)data.updateWorkout(workout.id,change)}
 const editEx=(id:string,change:(ex:WorkoutExercise)=>WorkoutExercise)=>save(w=>({...w,exercises:w.exercises.map(ex=>ex.id===id?change(ex):ex)}))
 const editSet=(exId:string,setId:string,change:(s:WorkoutSet)=>WorkoutSet)=>editEx(exId,ex=>({...ex,sets:ex.sets.map(s=>s.id===setId?change(s):s)}))
 const setWeight=(ex:WorkoutExercise,s:WorkoutSet,value:string)=>{const n=parseWeight(value);editSet(ex.id,s.id,item=>({...item,weight:n===null?null:data.settings.unit==='lb'?toKg(n):n,completed:n===null?false:item.completed,completedAt:n===null?undefined:item.completedAt}))}
 const timerAction=(action:'pause'|'resume'|'restart'|'stop'|'add'|'subtract')=>save(w=>{const t=w.timer;if(!t)return w;if(action==='stop')return {...w,timer:undefined};if(action==='restart')return {...w,timer:restartTimer(t)};if(action==='pause')return {...w,timer:pauseTimer(t)};if(action==='resume')return {...w,timer:resumeTimer(t)};return {...w,timer:adjustTimer(t,action==='add'?30:-30)}})
 const start=(routine?:Routine)=>{
  const exercises=routine?.exercises.slice().sort((a,b)=>a.order-b.order).map((re,i)=>{const source=data.exercises.find(e=>e.id===re.exerciseId);if(!source)return null;const blank=snapshot(source,{...re,order:i},routine.heavyDuty);const targets=planExercise(blank,data.workouts).targets;return {...blank,sets:blank.sets.map((s,j)=>({...s,...targets[j]}))}}).filter((ex):ex is WorkoutExercise=>ex!==null)??[]
  const next:Workout={id:uid(),routineId:routine?.id,name:routine?.name??'Sesión libre',status:'active',startedAt:Date.now(),updatedAt:Date.now(),exercises,activeExerciseId:exercises[0]?.id,activeSetId:exercises[0]?.sets[0]?.id,notes:''}
  data.saveWorkout(next)
 }
 const choose=(id:string)=>save(w=>{const target=w.exercises.find(e=>e.id===id);return {...w,activeExerciseId:id,activeSetId:target?.sets.find(s=>!s.completed)?.id??target?.sets.at(-1)?.id}})
 const chooseSet=(id:string)=>save(w=>({...w,activeExerciseId:exercise?.id,activeSetId:id}))
 const moveExercise=(direction:-1|1)=>{if(!exercise)return;const items=[...ordered],other=exerciseIndex+direction;if(other<0||other>=items.length)return;[items[exerciseIndex],items[other]]=[items[other],items[exerciseIndex]];save(w=>({...w,exercises:items.map((item,i)=>({...item,order:i}))}))}
 const moveSet=(direction:-1|1)=>{if(!exercise||!currentSet)return;const other=setIndex+direction;if(other<0||other>=exercise.sets.length)return;editEx(exercise.id,item=>{const sets=[...item.sets];[sets[setIndex],sets[other]]=[sets[other],sets[setIndex]];return {...item,sets}})}
 const nextExercise=()=>{if(!exercise)return;const next=ordered[exerciseIndex+1]??ordered.find(e=>e.id!==exercise.id&&e.sets.some(s=>!s.completed));if(next)choose(next.id)}
 const confirmSet=async()=>{
  if(!workout||!exercise||!currentSet||!plan||!canConfirmSet(exercise,currentSet)||currentSet.completed||actionInProgress.current)return
  actionInProgress.current=true;setBusy(true)
  try{
   const exId=exercise.id,setId=currentSet.id,index=setIndex,planned=plan.targets
   const nextSet=exercise.sets.find((s,i)=>i>setIndex&&!s.completed)
   const nextExercise=!nextSet?(ordered.slice(exerciseIndex+1).find(e=>e.sets.some(s=>!s.completed))??ordered.find(e=>e.id!==exercise.id&&e.sets.some(s=>!s.completed))):undefined
   save(w=>({...w,exercises:w.exercises.map(item=>{if(item.id!==exId)return item;const marked={...item,sets:item.sets.map(s=>s.id===setId?{...s,completed:true,completedAt:Date.now()}:s)};return adaptNextSet(marked,index,planned)}),timer:exercise.restSeconds>0?startTimer(exercise.restSeconds):w.timer,activeExerciseId:nextExercise?.id??exId,activeSetId:nextSet?.id??nextExercise?.sets.find(s=>!s.completed)?.id??setId}))
   await data.flush()
  }catch(error){data.setError(String(error))}
  finally{actionInProgress.current=false;setBusy(false)}
 }
 const finish=async()=>{
  if(!workout||actionInProgress.current)return
  if(!historical&&!confirm(completed<total?'Hay series sin confirmar. ¿Finalizar de todos modos?':'¿Finalizar este entrenamiento?'))return
  actionInProgress.current=true;setBusy(true)
  try{if(!historical)save(w=>({...w,status:'done',endedAt:Date.now(),timer:undefined}));await data.flush();navigate('/progreso')}
  catch(error){data.setError(String(error))}
  finally{actionInProgress.current=false;setBusy(false)}
 }

 if(edit&&!workout)return <div className="card empty">No se encontró el entrenamiento solicitado.</div>
 if(!workout){
  const routines=data.routines.filter(r=>!r.archived),today=new Date().getDay()
  const recommended=routines.find(r=>r.day===today)??routines.slice().sort((a,b)=>{const last=(r:Routine)=>Math.max(0,...data.workouts.filter(w=>w.routineId===r.id&&w.status==='done').map(w=>w.startedAt));return last(a)-last(b)})[0]
  return <><h1 className="heading">Entrenar</h1>{recommended&&<section className="card coach-start"><span className="badge">{recommended.day===today?'Programada hoy':'Sugerida para continuar'}</span><h2>{recommended.name}</h2><p className="muted">{recommended.exercises.length} ejercicios · {recommended.heavyDuty?'Heavy Duty':'Doble progresión'}</p><button className="btn primary coach-main-button" onClick={()=>start(recommended)}>Comenzar entrenamiento</button></section>}<h2 className="subheading">Otras rutinas</h2>{routines.filter(r=>r.id!==recommended?.id).map(r=><div className="card row between" key={r.id}><div><strong>{r.name}</strong><div className="muted small">{r.exercises.length} ejercicios{r.heavyDuty?' · Heavy Duty':''}</div></div><button className="btn" onClick={()=>start(r)}>Iniciar</button></div>)}<details className="card"><summary>Sesión libre</summary><p className="muted small">Elige ejercicios durante la sesión.</p><button className="btn" onClick={()=>start()}>Iniciar sesión libre</button></details></>
 }
 const previous=plan?.previous
 const previousSets=previous?.sets.filter(s=>s.completed)??[]
 const unit=data.settings.unit
 const increment=exercise?.increment&&exercise.increment>0?exercise.increment:1
 const setLabel=exercise&&currentSet?exercise.name+' serie '+(setIndex+1):''
 const canConfirm=!!exercise&&!!currentSet&&!currentSet.completed&&canConfirmSet(exercise,currentSet)

 return <>
  <div className="row between wrap"><div><h1 className="heading">{workout.name}</h1><div className="muted small">{historical?'Editando historial · ':''}Iniciado {date(workout.startedAt)}</div></div><span className="badge">{historical?'Finalizado':'En curso'}</span></div>
  <div className="coach-progress-copy">{completed} de {total} series confirmadas · {ordered.filter(e=>e.sets.length>0&&e.sets.every(s=>s.completed)).length} de {ordered.length} ejercicios</div>
  <div className="coach-progress" role="progressbar" aria-label="Progreso del entrenamiento" aria-valuemin={0} aria-valuemax={Math.max(1,total)} aria-valuenow={completed}><div style={{width:(total?completed/total*100:0)+'%'}}/></div>
  {ordered.length>0&&<div className="coach-exercises" aria-label="Ejercicios del entrenamiento">{ordered.map((ex,i)=><button key={ex.id} className={'coach-exercise-tab'+(ex.id===exercise?.id?' active':'')} aria-current={ex.id===exercise?.id?'step':undefined} onClick={()=>choose(ex.id)}><span>{i+1}. {ex.name}</span><small>{ex.sets.filter(s=>s.completed).length}/{ex.sets.length}</small></button>)}</div>}
  {exercise&&currentSet&&plan?<section className="card coach-card">
   <div className="row between wrap"><span className="badge">Ejercicio {exerciseIndex+1} de {ordered.length}</span><span className="muted small">{exercise.primary}{exercise.supersetId?' · Superserie '+exercise.supersetId:''}</span></div>
   <h2 className="coach-title">{exercise.name}</h2>
   <p className="coach-reason">{plan.reason}</p>
   <div className="coach-previous"><strong>Sesión anterior</strong>{plan.previousAt?<span>{date(plan.previousAt)} · {previousSets.length?previousSets.map(s=>(s.weight===null?'sin carga':showWeight(s.weight,unit)+' '+unit)+' × '+(s.reps??'—')).join(' · '):'sin series confirmadas'}</span>:<span>Sin historial comparable. Registra solo el peso inicial y las repeticiones reales.</span>}</div>
   <div className="coach-set-nav" aria-label="Series del ejercicio">{exercise.sets.map((s,i)=><button key={s.id} className={'coach-set-tab'+(s.id===currentSet.id?' active':'')} aria-pressed={s.id===currentSet.id} onClick={()=>chooseSet(s.id)}>Serie {i+1}{s.completed?' ✓':''}</button>)}</div>
   <div className="coach-target-caption">{currentSet.completed?'Resultado registrado':'Objetivo de la serie '+(setIndex+1)}{currentSet.type==='fallo'?' · serie principal':''}</div>
   <div className={'coach-targets'+(!needsWeight(exercise)?' no-weight':'')}>
    {needsWeight(exercise)&&<div className="coach-target"><span className="label">Peso · {unit}</span><div className="coach-stepper"><button aria-label="Bajar peso" disabled={currentSet.weight===null||busy} onClick={()=>editSet(exercise.id,currentSet.id,s=>({...s,weight:Math.max(0,(s.weight??0)-increment)}))}>−</button><WeightField key={currentSet.id+'-weight'} label={setLabel+' peso'} weight={currentSet.weight} unit={unit} onChange={value=>setWeight(exercise,currentSet,value)}/><button aria-label="Subir peso" disabled={currentSet.weight===null||busy} onClick={()=>editSet(exercise.id,currentSet.id,s=>({...s,weight:(s.weight??0)+increment}))}>+</button></div><small className="muted">Paso: {showWeight(increment,unit)} {unit}</small></div>}
    <div className="coach-target"><span className="label">Repeticiones</span><div className="coach-stepper"><button aria-label="Bajar repeticiones" disabled={currentSet.reps===null||currentSet.reps<=1||busy} onClick={()=>editSet(exercise.id,currentSet.id,s=>({...s,reps:Math.max(1,(s.reps??1)-1)}))}>−</button><RepsField key={currentSet.id+'-reps'} label={setLabel+' repeticiones'} reps={currentSet.reps} onChange={value=>editSet(exercise.id,currentSet.id,s=>{const reps=parseReps(value);return {...s,reps,completed:reps===null?false:s.completed,completedAt:reps===null?undefined:s.completedAt}})}/><button aria-label="Subir repeticiones" disabled={currentSet.reps===null||busy} onClick={()=>editSet(exercise.id,currentSet.id,s=>({...s,reps:(s.reps??0)+1}))}>+</button></div><small className="muted">Rango: {exercise.targetMin}–{exercise.targetMax}</small></div>
   </div>
   <div className="coach-rest-hint">Descanso indicado: <strong>{exercise.restSeconds} s</strong> después de confirmar</div>
   {!currentSet.completed?<button className="btn primary coach-main-button" aria-label={'Completar '+setLabel} disabled={!canConfirm||busy} onClick={()=>void confirmSet()}>{busy?'Guardando…':'Confirmar serie'}</button>:<div className="coach-done"><strong>Serie confirmada</strong><button className="btn small" onClick={()=>editSet(exercise.id,currentSet.id,s=>({...s,completed:false,completedAt:undefined}))}>Deshacer confirmación</button></div>}
   {!canConfirm&&!currentSet.completed&&<p className="muted small">Introduce {needsWeight(exercise)?'un peso válido y ':''}repeticiones enteras mayores que cero para confirmar.</p>}
   <details className="coach-details"><summary>Detalles avanzados de la serie</summary><div className="grid two">
    <label><span className="label">RIR · opcional</span><input className="field" type="number" min="0" max="10" step="1" value={currentSet.rir??''} onChange={e=>editSet(exercise.id,currentSet.id,s=>({...s,rir:boundedNumber(e.target.value,0,10)}))}/></label>
    <label><span className="label">RPE · opcional</span><input className="field" type="number" min="1" max="10" step="any" value={currentSet.rpe??''} onChange={e=>editSet(exercise.id,currentSet.id,s=>({...s,rpe:boundedNumber(e.target.value,1,10)}))}/></label>
    <label><span className="label">Calidad 1–5</span><input className="field" type="number" min="1" max="5" step="1" value={currentSet.quality??''} onChange={e=>editSet(exercise.id,currentSet.id,s=>({...s,quality:boundedNumber(e.target.value,1,5,true)}))}/></label>
    <label><span className="label">Tipo de serie</span><select className="field" value={currentSet.type} onChange={e=>editSet(exercise.id,currentSet.id,s=>({...s,type:e.target.value as WorkoutSet['type']}))}>{[['calentamiento','Calentamiento'],['aproximacion','Aproximación'],['efectiva','Efectiva'],['fallo','Al fallo'],['drop','Drop set'],['rest_pause','Rest-pause']].map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
    <label><span className="label">Descanso real · s</span><input className="field" type="number" min="0" step="1" value={currentSet.restSeconds??''} onChange={e=>editSet(exercise.id,currentSet.id,s=>({...s,restSeconds:boundedNumber(e.target.value,0,3600,true)}))}/></label>
   </div><label><span className="label">Notas de la serie</span><textarea className="field" rows={2} value={currentSet.notes} onChange={e=>editSet(exercise.id,currentSet.id,s=>({...s,notes:e.target.value}))}/></label>{data.exercises.find(e=>e.id===exercise.exerciseId)?.machineSetup&&<p className="muted small">Máquina: {data.exercises.find(e=>e.id===exercise.exerciseId)?.machineSetup}</p>}</details>
  </section>:<section className="card empty">Añade un ejercicio para empezar la sesión.</section>}
  <div className="coach-navigation"><button className="btn" disabled={exerciseIndex<=0} onClick={()=>choose(ordered[exerciseIndex-1].id)}>← Anterior</button><button className="btn" disabled={ordered.length<2} onClick={nextExercise}>{exercise?.sets.some(s=>!s.completed)?'Saltar ejercicio':'Siguiente ejercicio'} →</button></div>
  <details className="card coach-details"><summary>Opciones del entrenamiento</summary><div className="grid two">
   <label><span className="label">Energía antes · opcional</span><select className="field" value={workout.energy??''} onChange={e=>save(w=>({...w,energy:e.target.value?Number(e.target.value):undefined}))}><option value="">Sin registrar</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}/5</option>)}</select></label>
   <label><span className="label">Sueño · horas</span><input className="field" type="number" min="0" max="24" value={workout.sleepHours??''} onChange={e=>save(w=>({...w,sleepHours:boundedNumber(e.target.value,0,24)??undefined}))}/></label>
   <label><span className="label">Sensaciones después</span><select className="field" value={workout.feeling??''} onChange={e=>save(w=>({...w,feeling:e.target.value?Number(e.target.value):undefined}))}><option value="">Sin registrar</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}/5</option>)}</select></label>
   <label><span className="label">Notas del entrenamiento</span><textarea className="field" rows={2} value={workout.notes} onChange={e=>save(w=>({...w,notes:e.target.value}))}/></label>
  </div>
  {exercise&&<><div className="divider"/><div className="row wrap"><button className="btn small" onClick={()=>{const next=makeSet(exercise.sets.at(-1)?.type==='fallo'?'fallo':'efectiva');const last=exercise.sets.at(-1);next.weight=last?.weight??null;next.reps=last?.reps??null;save(w=>({...w,exercises:w.exercises.map(e=>e.id===exercise.id?{...e,sets:[...e.sets,next]}:e),activeExerciseId:exercise.id,activeSetId:next.id}))}}>+ Serie</button><button className="btn small" disabled={setIndex<=0} onClick={()=>moveSet(-1)}>↑ Serie</button><button className="btn small" disabled={setIndex<0||setIndex>=exercise.sets.length-1} onClick={()=>moveSet(1)}>↓ Serie</button><button className="btn small" disabled={exerciseIndex<=0} onClick={()=>moveExercise(-1)}>↑ Ejercicio</button><button className="btn small" disabled={exerciseIndex>=ordered.length-1} onClick={()=>moveExercise(1)}>↓ Ejercicio</button><button className="btn small danger" disabled={!currentSet} onClick={()=>{if(currentSet&&confirm('¿Eliminar esta serie?'))save(w=>({...w,exercises:w.exercises.map(e=>e.id===exercise.id?{...e,sets:e.sets.filter(s=>s.id!==currentSet.id)}:e),activeSetId:undefined}))}}>Eliminar serie</button><button className="btn small danger" onClick={()=>{if(confirm('¿Quitar este ejercicio de la sesión?'))save(w=>({...w,exercises:w.exercises.filter(e=>e.id!==exercise.id),activeExerciseId:undefined,activeSetId:undefined}))}}>Quitar ejercicio</button></div><label className="row small muted">Descanso automático <input className="field compact" style={{width:80}} type="number" min="0" step="1" value={exercise.restSeconds} onChange={e=>editEx(exercise.id,x=>({...x,restSeconds:boundedNumber(e.target.value,0,3600,true)??0}))}/> s</label></>}
  <div className="divider"/><div className="row wrap"><select aria-label="Seleccionar ejercicio" className="field grow" value={addExercise} onChange={e=>setAddExercise(e.target.value)}><option value="">Añadir otro ejercicio</option>{data.exercises.filter(e=>!e.archived).sort((a,b)=>a.name.localeCompare(b.name)).map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select><button className="btn" disabled={!addExercise} onClick={()=>{const source=data.exercises.find(e=>e.id===addExercise);if(!source)return;const blank=snapshot(source,{targetSets:3,repMin:8,repMax:12,targetRir:2,restSeconds:data.settings.defaultRest,order:ordered.length});const targets=planExercise(blank,history).targets;const next={...blank,sets:blank.sets.map((s,i)=>({...s,...targets[i]}))};save(w=>({...w,exercises:[...w.exercises,next],activeExerciseId:next.id,activeSetId:next.sets[0]?.id}));setAddExercise('')}}>Añadir</button></div>
  {!historical&&<><div className="divider"/><button className="btn danger" onClick={async()=>{if(!confirm('¿Descartar el entrenamiento? Se eliminarán todas sus series.'))return;try{await data.flush();await downloadBackup('descartar-entrenamiento');data.deleteWorkout(workout.id);await data.flush()}catch(error){data.setError(String(error))}}}>Descartar entrenamiento</button></>}
  </details>
  <button className="btn coach-finish" disabled={busy} onClick={()=>void finish()}>{historical?'Guardar cambios':'Finalizar entrenamiento'}</button>
  {timer&&!historical&&<div className="coach-timer" role="timer"><span>Descanso <strong>{clock(remaining)}</strong></span><div><button aria-label={timer.paused?'Reanudar descanso':'Pausar descanso'} onClick={()=>timerAction(timer.paused?'resume':'pause')}>{timer.paused?'▶':'Ⅱ'}</button><button aria-label="Añadir 30 segundos" onClick={()=>timerAction('add')}>+30</button><button aria-label="Reiniciar descanso" onClick={()=>timerAction('restart')}>↻</button><button aria-label="Detener descanso" onClick={()=>timerAction('stop')}>×</button></div></div>}
 </>
}
