import { effectiveLoad, exerciseHistory, isEffective, validOneRm, volume } from './metrics'
import type { Workout, WorkoutExercise } from './types'
export interface Advice {kind:'increase'|'reps'|'review'|'plateau';message:string;evidence:string}
export function progression(current:WorkoutExercise,workouts:Workout[]):Advice|undefined{
 const history=exerciseHistory(workouts,current.exerciseId).filter(x=>x.exercise.weightMode===current.weightMode&&x.exercise.equipment===current.equipment)
 const recent=history.at(-1)?.exercise;if(!recent)return
 const sets=recent.sets.filter(s=>isEffective(s)&&s.type!=='drop'&&s.type!=='rest_pause')
 if(!sets.length)return
 const priorSets=history.at(-2)?.exercise.sets.filter(s=>isEffective(s)&&s.type!=='drop'&&s.type!=='rest_pause')??[]
 const steady=priorSets.length===sets.length&&sets.every((s,i)=>(s.reps??0)>=(priorSets[i]?.reps??0))
 const adequate=history.length>=2&&steady&&history.slice(-2).every(({exercise})=>{const working=exercise.sets.filter(s=>isEffective(s)&&s.type!=='drop'&&s.type!=='rest_pause');return working.length>0&&working.every(s=>(s.reps??0)>=current.targetMax&&(s.rir===null||s.rir>=current.targetRir-1)&&(s.quality===null||s.quality>=3))})
 const load=sets[0].weight
 if(adequate&&load!==null&&current.increment>0&&current.weightMode!=='ninguno'&&(current.weightMode!=='asistencia'||load>0)){const verb=current.weightMode==='asistencia'?'reducir la asistencia':'subir la carga';return {kind:'increase',message:`Puedes ${verb} ${current.increment} kg la próxima vez.`,evidence:`Dos sesiones seguidas alcanzaron ${current.targetMax} repeticiones en todas las series de trabajo con técnica y RIR disponibles adecuados.`}}
 if(history.length>=2){const previous=history.at(-2)!.exercise,previousSet=previous.sets.find(s=>isEffective(s)&&s.type!=='drop'&&s.type!=='rest_pause'),first=sets[0];if(previousSet?.weight!==null&&previousSet?.weight!==undefined&&first.weight!==null&&current.weightMode!=='asistencia'&&first.weight-previousSet.weight>current.increment*2&&(first.reps??0)<current.targetMin)return {kind:'review',message:'El último salto de carga puede ser demasiado grande.',evidence:`La carga subió ${Number((first.weight-previousSet.weight).toFixed(2))} kg y bajaste de ${current.targetMin} repeticiones.`}}
 if(history.length>=3){
  if(current.weightMode==='asistencia'){const samples=history.slice(-3).map(x=>x.exercise.sets.filter(isEffective).map(s=>({weight:s.weight,reps:s.reps})).at(0));if(samples.every((s,i)=>s&&s.weight===samples[0]?.weight&&(i===0||(s.reps??0)<=(samples[i-1]?.reps??0))))return {kind:'plateau',message:'Mantén la asistencia y busca una repetición más, o revisa la técnica.',evidence:'Tres sesiones con la misma asistencia sin aumentar repeticiones.'}}
  const volumes=history.slice(-3).map(x=>volume(x.exercise));if(volumes[0]>0&&volumes[1]>0&&volumes[2]>0&&Math.abs(volumes[2]-volumes[1])/volumes[1]>.4)return {kind:'review',message:'Revisa el cambio reciente de volumen y tu recuperación.',evidence:`El volumen cambió ${Math.round(Math.abs(volumes[2]-volumes[1])/volumes[1]*100)} % respecto a la sesión anterior.`}
  const last=history.slice(-3).map(x=>Math.max(0,...x.exercise.sets.map(s=>validOneRm(x.exercise,s)??0)))
  if(last.every((n,i)=>i===0||n<last[i-1]*0.97))return {kind:'review',message:'Revisa recuperación, técnica o carga antes de incrementar.',evidence:'La fuerza estimada bajó en las últimas 3 sesiones comparables.'}
  if(Math.max(...last)-Math.min(...last)<0.01*Math.max(...last)&&last[0]>0)return {kind:'plateau',message:'Prueba aumentar repeticiones o ajustar el incremento.',evidence:'Sin avance apreciable en 3 sesiones comparables.'}
 }
 const best=Math.max(...sets.map(s=>s.reps??0));const displayed=load===null?'la carga actual':`${effectiveLoad(load,current.weightMode,current.barWeight)??load} kg`
 return {kind:'reps',message:`Mantén ${displayed} e intenta superar ${best} repeticiones.`,evidence:`La última sesión quedó por debajo del límite de ${current.targetMax} repeticiones.`}
}
