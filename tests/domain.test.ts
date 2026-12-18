import { describe, expect, it } from 'vitest'
import { estimateOneRm, plateCalculator, records, toKg, toLb, volume } from '../src/domain/metrics'
import { progression } from '../src/domain/progression'
import { adaptNextSet, canConfirmSet, parseReps, parseWeight, planExercise } from '../src/domain/coach'
import { adjustTimer, pauseTimer, restartTimer, resumeTimer, startTimer, timeLeft } from '../src/domain/timer'
import { validateBackup } from '../src/db/store'
import { compareSessions, periodVolumes, sessionPoints } from '../src/domain/aggregates'
import { compareHeavySets } from '../src/domain/aggregates'
import { makeSet, type Workout, type WorkoutExercise, type WorkoutSet } from '../src/domain/types'
const settings={id:'main' as const,unit:'kg' as const,theme:'dark' as const,defaultRest:120}
const set=(weight:number,reps:number,rir=2):WorkoutSet=>({id:crypto.randomUUID(),type:'efectiva',weight,reps,rir,rpe:null,restSeconds:null,notes:'',quality:4,completed:true})
const ex=(sets:WorkoutSet[]):WorkoutExercise=>({id:'we',exerciseId:'press',name:'Press',primary:'Pecho',secondary:['Tríceps'],weightMode:'total',equipment:'barra',increment:2.5,targetMin:8,targetMax:12,targetRir:2,restSeconds:120,order:0,sets})
const workout=(date:number,sets:WorkoutSet[]):Workout=>({id:String(date),name:'Prueba',startedAt:date,endedAt:date+1000,status:'done',exercises:[ex(sets)],notes:'',updatedAt:date})
describe('métricas',()=>{
 it('suma volumen efectivo y excluye calentamiento',()=>{const warm={...set(20,12),type:'calentamiento' as const};expect(volume(ex([set(70,10),set(70,8),warm]))).toBe(1260)})
 it('estima 1RM Epley sólo en rango válido',()=>{expect(estimateOneRm(100,5)).toBeCloseTo(116.667,2);expect(estimateOneRm(100,11)).toBeNull()})
 it('convierte unidades de ida y vuelta',()=>expect(toKg(toLb(100))).toBeCloseTo(100,8))
 it('calcula discos usando barra configurable',()=>expect(plateCalculator(100,15,[20,15,10,5,2.5,1.25])).toEqual({plates:[20,20,2.5],actual:100,remainder:0}))
 it('detecta marcas nuevas y anteriores sin duplicar al recalcular',()=>{const ws=[workout(1,[set(70,8)]),workout(2,[set(75,8)])];const r=records(ws).filter(x=>x.kind==='peso');expect(r).toHaveLength(2);expect(r[1].previous).toBe(70);expect(records(ws)).toEqual(records(ws))})
 it('agrupa volumen por período y compara sesiones',()=>{const w1=workout(new Date(2026,0,5).getTime(),[set(70,8)]),w2=workout(new Date(2026,0,7).getTime(),[set(75,8)]);const points=sessionPoints([{workout:w1,exercise:w1.exercises[0]},{workout:w2,exercise:w2.exercises[0]}]);expect(periodVolumes(points,'week')[0].volume).toBe(1160);expect(compareSessions(points)?.load).toBe(5)})
})
describe('progresión y estancamiento',()=>{
 it('sugiere carga tras dos sesiones consistentes',()=>{const a=progression(ex([set(70,12)]),[workout(1,[set(70,12),set(70,12)]),workout(2,[set(70,12),set(70,12)])]);expect(a?.kind).toBe('increase');expect(a?.evidence).toContain('Dos sesiones')})
 it('sugiere repeticiones si falta techo',()=>expect(progression(ex([set(70,9)]),[workout(1,[set(70,9)])])?.kind).toBe('reps'))
 it('detecta caída repetida sólo con historia suficiente',()=>{const ws=[workout(1,[set(80,8)]),workout(2,[set(75,8)]),workout(3,[set(70,8)])];expect(progression(ex([set(70,8)]),ws)?.kind).toBe('review');expect(progression(ex([set(80,8)]),ws.slice(0,1))?.kind).not.toBe('review')})
 it('adapta asistencia tras consistencia',()=>{const e={...ex([set(20,12)]),weightMode:'asistencia' as const};const ws=[1,2].map(n=>({...workout(n,[set(20,12)]),exercises:[e]}));expect(progression(e,ws)?.message).toContain('reducir la asistencia')})
 it('detecta salto excesivo de carga',()=>{const ws=[workout(1,[set(70,8)]),workout(2,[set(80,6)])];expect(progression(ex([set(80,6)]),ws)?.evidence).toContain('10 kg')})
 it('detecta estancamiento con asistencia comparable',()=>{const ws=[1,2,3].map(n=>({...workout(n,[set(30,8)]),exercises:[{...ex([set(30,8)]),weightMode:'asistencia' as const}]}));expect(progression(ws[2].exercises[0],ws)?.kind).toBe('plateau')})
 it('compara la serie principal sin mezclar drop sets',()=>{const a=workout(1,[{...set(70,8),type:'fallo'}, {...set(50,12),type:'drop'}]),b=workout(2,[{...set(70,9),type:'fallo'}]);expect(compareHeavySets([{workout:a,exercise:a.exercises[0]},{workout:b,exercise:b.exercises[0]}])?.current.reps).toBe(9)})
 it('no etiqueta como Heavy Duty dos sesiones estándar',()=>{const a=workout(1,[set(70,8)]),b=workout(2,[set(70,9)]);expect(compareHeavySets([{workout:a,exercise:a.exercises[0]},{workout:b,exercise:b.exercises[0]}])).toBeNull()})
})
describe('entrenador de series',()=>{
 it('deja vacíos los objetivos sin historial y exige confirmación válida',()=>{const fresh=ex([makeSet()]);expect(planExercise(fresh,[]).targets).toEqual([{weight:null,reps:null}]);expect(canConfirmSet(fresh,fresh.sets[0])).toBe(false);expect(canConfirmSet(fresh,{...fresh.sets[0],weight:50,reps:8})).toBe(true)})
 it('mantiene peso y propone una repetición más tras una sesión',()=>{const target=planExercise(ex([makeSet()]),[workout(1,[set(70,9)])]).targets[0];expect(target).toEqual({weight:70,reps:10})})
 it('sube la carga y vuelve al mínimo solo tras dos sesiones completas',()=>{const target=planExercise(ex([makeSet()]),[workout(1,[set(70,12)]),workout(2,[set(70,12)])]).targets[0];expect(target).toEqual({weight:72.5,reps:8})})
 it('ajusta la meta tras una caída sin subir el peso',()=>{const target=planExercise(ex([makeSet()]),[workout(1,[set(70,10)]),workout(2,[set(70,8)])]).targets[0];expect(target).toEqual({weight:70,reps:8})})
 it('no sube la carga si las repeticiones bajan aunque ambas sesiones superen el rango',()=>{const target=planExercise(ex([makeSet()]),[workout(1,[set(70,14)]),workout(2,[set(70,12)])]).targets[0];expect(target).toEqual({weight:70,reps:12})})
 it('reduce la asistencia y conserva aproximaciones Heavy Duty',()=>{const old=workout(1,[{...set(40,10),type:'aproximacion'},{...set(70,12),type:'fallo'}]);const next=workout(2,[{...set(40,10),type:'aproximacion'},{...set(70,12),type:'fallo'}]);const current=ex([makeSet('aproximacion'),makeSet('fallo')]);expect(planExercise(current,[old,next]).targets).toEqual([{weight:40,reps:10},{weight:72.5,reps:8}]);const assisted={...ex([makeSet()]),weightMode:'asistencia' as const};const sessions=[1,2].map(n=>({...workout(n,[set(20,12)]),exercises:[{...assisted,sets:[set(20,12)]}]}));expect(planExercise(assisted,sessions).targets[0].weight).toBe(17.5)})
 it('usa el resultado confirmado para la siguiente serie sin marcarla como realizada',()=>{const current=ex([{...makeSet(),weight:70,reps:8}, {...makeSet(),weight:70,reps:9}]);const changed=adaptNextSet(current,0,[{weight:70,reps:8},{weight:70,reps:9}]);expect(changed.sets[1]).toMatchObject({weight:70,reps:8,completed:false});expect(current.sets[1].reps).toBe(9)})
 it('precarga la siguiente serie de la primera sesión sin inventar una confirmación',()=>{const current=ex([{...makeSet(),weight:60,reps:8,completed:true},{...makeSet()}]);const changed=adaptNextSet(current,0,[{weight:null,reps:null},{weight:null,reps:null}]);expect(changed.sets[1]).toMatchObject({weight:60,reps:8,completed:false})})
 it('conserva un ajuste manual de la siguiente serie',()=>{const current=ex([{...makeSet(),weight:70,reps:7,completed:true},{...makeSet(),weight:65,reps:10}]);const changed=adaptNextSet(current,0,[{weight:70,reps:9},{weight:70,reps:9}]);expect(changed.sets[1]).toMatchObject({weight:65,reps:10,completed:false})})
 it('no usa sesiones activas ni modalidades incompatibles como referencia',()=>{const active={...workout(1,[set(70,10)]),status:'active' as const},other={...workout(2,[set(70,10)]),exercises:[{...ex([set(70,10)]),equipment:'máquina'}]};expect(planExercise(ex([makeSet()]),[active,other]).targets[0]).toEqual({weight:null,reps:null})})
 it('acepta solo repeticiones enteras positivas',()=>{expect(parseReps('8')).toBe(8);for(const value of ['', '0','8.5','-1','1e2','2a'])expect(parseReps(value)).toBeNull()})
 it('acepta carga decimal con coma o punto y rechaza texto no numérico',()=>{expect(parseWeight('70,5')).toBe(70.5);expect(parseWeight('.5')).toBe(0.5);for(const value of ['', '-1','1e2','x10'])expect(parseWeight(value)).toBeNull()})
})
describe('respaldo y temporizador',()=>{
 it('rechaza esquemas futuros y datos mal formados',()=>{expect(()=>validateBackup({schemaVersion:99,exercises:[],routines:[],workouts:[],settings:[settings]})).toThrow();expect(()=>validateBackup({schemaVersion:2,exercises:[{}],routines:[],workouts:[],settings:[settings]})).toThrow()})
 it('rechaza series incompletas antes de importar',()=>{const w=workout(1,[set(70,8)]);w.exercises[0].sets[0].completed=undefined as unknown as boolean;expect(()=>validateBackup({schemaVersion:2,exportedAt:'',exercises:[],routines:[],workouts:[w],settings:[settings]})).toThrow('Entrenamientos inválidos')})
 it('acepta un respaldo válido',()=>expect(validateBackup({schemaVersion:2,exportedAt:'',exercises:[],routines:[],workouts:[],settings:[settings]}).workouts).toEqual([]))
 it('rechaza identificadores duplicados y números no finitos antes de escribir',()=>{const w=workout(1,[set(70,8)]);expect(()=>validateBackup({schemaVersion:2,exportedAt:'',exercises:[],routines:[],workouts:[w,{...w}],settings:[settings]})).toThrow('duplicados');const invalid=workout(2,[set(70,8)]);invalid.exercises[0].sets[0].weight=Number.NaN;expect(()=>validateBackup({schemaVersion:2,exportedAt:'',exercises:[],routines:[],workouts:[invalid],settings:[settings]})).toThrow('Entrenamientos inválidos')})
 it('rechaza series repetidas dentro del mismo entrenamiento',()=>{const s=set(70,8),w=workout(1,[s,{...s}]);expect(()=>validateBackup({schemaVersion:2,exportedAt:'',exercises:[],routines:[],workouts:[w],settings:[settings]})).toThrow('Entrenamientos inválidos')})
 it('rechaza reemplazos sin ajustes para no dejar la base incompleta',()=>expect(()=>validateBackup({schemaVersion:2,exportedAt:'',exercises:[],routines:[],workouts:[],settings:[]})).toThrow('Ajustes inválidos'))
 it('calcula tiempo por timestamp y conserva pausa',()=>{const t=startTimer(120,1000);expect(timeLeft(t,61000)).toBe(60000);const p=pauseTimer(t,61000);expect(timeLeft(p,999999)).toBe(60000);expect(timeLeft(resumeTimer(p,100000),130000)).toBe(30000);expect(timeLeft(adjustTimer(p,-30),999999)).toBe(30000)})
 it('reinicia el descanso completo',()=>expect(timeLeft(restartTimer(startTimer(90,1000),50000),50000)).toBe(90000))
})
