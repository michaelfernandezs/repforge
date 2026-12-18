import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { all, initDb, put, remove } from './db/store'
import type { Exercise, Routine, Settings, Workout } from './domain/types'
export interface DataContextValue {
 exercises:Exercise[];routines:Routine[];workouts:Workout[];settings:Settings;loading:boolean;pendingWrites:number;error:string|null;setError:(s:string|null)=>void
 saveExercise:(e:Exercise)=>void;deleteExercise:(id:string)=>void;saveRoutine:(r:Routine)=>void;deleteRoutine:(id:string)=>void
 saveWorkout:(w:Workout)=>void;updateWorkout:(id:string,f:(w:Workout)=>Workout)=>void;deleteWorkout:(id:string)=>void;saveSettings:(s:Settings)=>void;reload:()=>Promise<void>;flush:()=>Promise<void>
}
export const DataContext=createContext<DataContextValue|null>(null)
export const useData=()=>{const value=useContext(DataContext);if(!value)throw new Error('Sin proveedor de datos');return value}
export function useDataProvider():DataContextValue{
 const [exercises,setExercises]=useState<Exercise[]>([]),[routines,setRoutines]=useState<Routine[]>([]),[workouts,setWorkouts]=useState<Workout[]>([]),[settings,setSettings]=useState<Settings>({id:'main',unit:'kg',theme:'dark',defaultRest:120}),[loading,setLoading]=useState(true),[pendingWrites,setPendingWrites]=useState(0),[error,setError]=useState<string|null>(null)
 const workoutsRef=useRef<Workout[]>([])
 const queue=useRef<Promise<void>>(Promise.resolve())
 const writeFailure=useRef<unknown>(null)
 const enqueue=(job:()=>Promise<void>)=>{setPendingWrites(n=>n+1);queue.current=queue.current.then(job).catch(e=>{writeFailure.current=e;setError(`No se guardaron los últimos cambios: ${e instanceof Error?e.message:'error de almacenamiento'}. Recarga para recuperar los datos confirmados.`)}).finally(()=>setPendingWrites(n=>n-1))}
 const reload=async()=>{try{await queue.current;await initDb();const [ex,ro,wo,se]=await Promise.all([all<Exercise>('exercises'),all<Routine>('routines'),all<Workout>('workouts'),all<Settings>('settings')]);setExercises(ex);setRoutines(ro);workoutsRef.current=wo;setWorkouts(wo);if(se[0])setSettings(se[0]);writeFailure.current=null;setError(null)}catch(e){setError(e instanceof Error?e.message:'No se pudo cargar la base de datos')}finally{setLoading(false)}}
 useEffect(()=>{void reload()},[])
 const saveExercise=(e:Exercise)=>{setExercises(v=>[...v.filter(x=>x.id!==e.id),e]);enqueue(()=>put('exercises',e))}
 const deleteExercise=(id:string)=>{setExercises(v=>v.filter(x=>x.id!==id));enqueue(()=>remove('exercises',id))}
 const saveRoutine=(r:Routine)=>{setRoutines(v=>[...v.filter(x=>x.id!==r.id),r]);enqueue(()=>put('routines',r))}
 const deleteRoutine=(id:string)=>{setRoutines(v=>v.filter(x=>x.id!==id));enqueue(()=>remove('routines',id))}
 const saveWorkout=(w:Workout)=>{workoutsRef.current=[...workoutsRef.current.filter(x=>x.id!==w.id),w];setWorkouts(workoutsRef.current);enqueue(()=>put('workouts',w))}
 const updateWorkout=(id:string,f:(w:Workout)=>Workout)=>{let next:Workout|undefined;workoutsRef.current=workoutsRef.current.map(w=>{if(w.id!==id)return w;next={...f(w),updatedAt:Date.now()};return next});setWorkouts(workoutsRef.current);if(next)enqueue(()=>put('workouts',next!))}
 const deleteWorkout=(id:string)=>{workoutsRef.current=workoutsRef.current.filter(x=>x.id!==id);setWorkouts(workoutsRef.current);enqueue(()=>remove('workouts',id))}
 const saveSettings=(s:Settings)=>{setSettings(s);enqueue(()=>put('settings',s))}
 return {exercises,routines,workouts,settings,loading,pendingWrites,error,setError,saveExercise,deleteExercise,saveRoutine,updateWorkout,deleteRoutine,saveWorkout,deleteWorkout,saveSettings,reload,flush:async()=>{await queue.current;if(writeFailure.current)throw writeFailure.current}}
}
