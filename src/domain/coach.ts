import { exerciseHistory } from './metrics'
import { progression, type Advice } from './progression'
import type { Workout, WorkoutExercise, WorkoutSet } from './types'

const working=(type:WorkoutSet['type'])=>['efectiva','fallo','drop','rest_pause'].includes(type)
const main=(type:WorkoutSet['type'])=>type==='efectiva'||type==='fallo'
export interface SetTarget { weight:number|null; reps:number|null }
export interface ExercisePlan { targets:SetTarget[]; previous:WorkoutExercise|null; previousAt:number|null; advice:Advice|undefined; reason:string }

export function parseReps(value:string):number|null{
 if(!/^[1-9]\d*$/.test(value))return null
 const reps=Number(value)
 return Number.isSafeInteger(reps)?reps:null
}

export function parseWeight(value:string):number|null{
 const normalized=value.trim().replace(',','.')
 if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized))return null
 const weight=Number(normalized)
 return Number.isFinite(weight)&&weight>=0?weight:null
}

export function canConfirmSet(exercise:WorkoutExercise,set:WorkoutSet):boolean{
 return Number.isSafeInteger(set.reps)&&set.reps!==null&&set.reps>0&&(exercise.weightMode==='ninguno'||set.weight!==null&&Number.isFinite(set.weight)&&set.weight>=0)
}

export function planExercise(exercise:WorkoutExercise,workouts:Workout[]):ExercisePlan{
 const history=exerciseHistory(workouts,exercise.exerciseId).filter(({exercise:old})=>old.weightMode===exercise.weightMode&&old.equipment===exercise.equipment)
 const latest=history.at(-1),previous=history.at(-2)
 const advice=progression(exercise,workouts)
 if(!latest)return {targets:exercise.sets.map(()=>({weight:null,reps:null})),previous:null,previousAt:null,advice:undefined,reason:'Primera sesión: registra el peso y las repeticiones reales. Serán la referencia para la próxima vez.'}
 let workIndex=0,setupIndex=0
 const lastWorking=latest.exercise.sets.filter(s=>s.completed&&working(s.type))
 const previousWorking=previous?.exercise.sets.filter(s=>s.completed&&working(s.type))??[]
 const lastSetup=latest.exercise.sets.filter(s=>s.completed&&!working(s.type))
 const targets=exercise.sets.map(set=>{
  const isMain=main(set.type),isWork=working(set.type),index=isWork?workIndex++:setupIndex++
  const old=isWork?(lastWorking[index]??lastWorking.at(-1)):(lastSetup[index]??null)
  if(!old)return {weight:null,reps:null}
  const rising=advice?.kind==='increase'&&isMain&&old.weight!==null
  const weight=exercise.weightMode==='ninguno'?null:rising?(exercise.weightMode==='asistencia'?Math.max(0,old.weight!-exercise.increment):old.weight!+exercise.increment):old.weight
  const oldReps=old.reps!==null&&Number.isSafeInteger(old.reps)&&old.reps>0?old.reps:null
  if(oldReps===null)return {weight,reps:null}
  if(!isMain)return {weight,reps:oldReps}
  if(rising)return {weight,reps:Math.max(1,exercise.targetMin)}
  const priorReps=previousWorking[index]?.reps
  const declined=priorReps!==null&&priorReps!==undefined&&oldReps<priorReps
  const reps=declined?oldReps:Math.min(exercise.targetMax,oldReps+1)
  return {weight,reps:Math.max(1,reps)}
 })
 const reason=advice?.message??'Usa el rendimiento anterior como referencia y ajusta el resultado real si hace falta.'
 return {targets,previous:latest.exercise,previousAt:latest.workout.startedAt,advice,reason}
}

export function adaptNextSet(exercise:WorkoutExercise,index:number,planned:SetTarget[]):WorkoutExercise{
 const actual=exercise.sets[index],next=exercise.sets[index+1]
 if(!actual||!next||next.completed||!(main(actual.type)&&main(next.type)||actual.type===next.type&& !working(actual.type)))return exercise
 const original=planned[index+1]
 if(!original)return exercise
 const weight=next.weight===original.weight&&actual.weight!==null?actual.weight:next.weight
 const reps=next.reps===original.reps&&actual.reps!==null?(original.reps===null?actual.reps:Math.min(original.reps,actual.reps)):next.reps
 return {...exercise,sets:exercise.sets.map((set,i)=>i===index+1?{...set,weight,reps}:set)}
}
