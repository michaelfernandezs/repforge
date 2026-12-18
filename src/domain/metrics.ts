import type { Workout, WorkoutExercise, WorkoutSet, WeightMode, Muscle } from './types'
export const isEffective=(s:WorkoutSet)=>s.completed&&['efectiva','fallo','drop','rest_pause'].includes(s.type)
export function effectiveLoad(weight:number|null,mode:WeightMode,barWeight=0):number|null{
 if(weight===null||weight<0||mode==='ninguno'||mode==='asistencia')return null
 if(mode==='por_lado')return weight*2+barWeight
 if(mode==='por_mancuerna')return weight*2
 return weight
}
export function volume(ex:WorkoutExercise):number{return ex.sets.filter(isEffective).reduce((sum,s)=>sum+(effectiveLoad(s.weight,ex.weightMode,ex.barWeight)??0)*(s.reps??0),0)}
export function estimateOneRm(weight:number,reps:number):number|null{return weight>0&&reps>=1&&reps<=10?weight*(1+reps/30):null}
export function validOneRm(ex:WorkoutExercise,s:WorkoutSet):number|null{
 if(!s.completed||!['efectiva','fallo'].includes(s.type)||ex.weightMode==='asistencia'||ex.weightMode==='ninguno'||s.reps===null)return null
 const load=effectiveLoad(s.weight,ex.weightMode,ex.barWeight);return load===null?null:estimateOneRm(load,s.reps)
}
export function toLb(kg:number){return kg*2.2046226218}
export function toKg(lb:number){return lb/2.2046226218}
export function plateCalculator(target:number,bar:number,plates:number[]):{plates:number[];actual:number;remainder:number}{
 if(target<bar||bar<0)throw new Error('El objetivo debe superar el peso de la barra')
 let rest=(target-bar)/2;const used:number[]=[]
 for(const p of [...plates].filter(x=>x>0).sort((a,b)=>b-a)){while(rest+1e-8>=p){used.push(p);rest-=p}}
 return {plates:used,actual:target-2*rest,remainder:2*rest}
}
export function weeklyMuscles(workouts:Workout[],now=Date.now()):Record<Muscle,{direct:number;indirect:number}>{
 const start=now-7*86400000;const result={} as Record<Muscle,{direct:number;indirect:number}>
 for(const w of workouts.filter(w=>w.status==='done'&&w.startedAt>=start))for(const e of w.exercises){const n=e.sets.filter(isEffective).length;(result[e.primary]??={direct:0,indirect:0}).direct+=n;for(const m of e.secondary)(result[m]??={direct:0,indirect:0}).indirect+=n}
 return result
}
export interface RecordMark {exerciseId:string;exerciseName:string;date:number;kind:'peso'|'reps'|'oneRm'|'volumen';value:number;previous?:number}
export function records(workouts:Workout[]):RecordMark[]{
 const best=new Map<string,number>(),out:RecordMark[]=[]
 const check=(ex:WorkoutExercise,date:number,kind:RecordMark['kind'],value:number,key:string=kind)=>{const k=`${ex.exerciseId}:${ex.weightMode}:${ex.equipment}:${key}`,old=best.get(k);if(old===undefined||value>old+1e-8){out.push({exerciseId:ex.exerciseId,exerciseName:ex.name,date,kind,value,previous:old});best.set(k,value)}}
 for(const w of [...workouts].filter(w=>w.status==='done').sort((a,b)=>a.startedAt-b.startedAt))for(const ex of w.exercises){const v=volume(ex);if(v>0)check(ex,w.startedAt,'volumen',v);for(const s of ex.sets.filter(isEffective)){const load=effectiveLoad(s.weight,ex.weightMode,ex.barWeight);if(load!==null&&load>0){check(ex,w.startedAt,'peso',load);if(s.reps!==null&&s.reps>0)check(ex,w.startedAt,'reps',s.reps,`reps:${load}`)}const one=validOneRm(ex,s);if(one!==null)check(ex,w.startedAt,'oneRm',one)}}
 return out
}
export function exerciseHistory(workouts:Workout[],exerciseId:string):{workout:Workout;exercise:WorkoutExercise}[]{return workouts.flatMap(workout=>workout.status==='done'?workout.exercises.filter(e=>e.exerciseId===exerciseId).map(exercise=>({workout,exercise})):[]).sort((a,b)=>a.workout.startedAt-b.workout.startedAt)}
