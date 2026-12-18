import { effectiveLoad, isEffective, volume } from './metrics'
import type { Workout, WorkoutExercise, WorkoutSet } from './types'
export interface SessionPoint {date:number;load:number;reps:number;volume:number;sets:number}
export function sessionPoints(history:{workout:Workout;exercise:WorkoutExercise}[]):SessionPoint[]{return history.map(({workout,exercise})=>{const sets=exercise.sets.filter(isEffective);return {date:workout.startedAt,load:Math.max(0,...sets.map(s=>effectiveLoad(s.weight,exercise.weightMode,exercise.barWeight)??0)),reps:Math.max(0,...sets.map(s=>s.reps??0)),volume:volume(exercise),sets:sets.length}})}
export function periodVolumes(points:SessionPoint[],period:'week'|'month'):{label:string;volume:number;sets:number;sessions:number}[]{
 const groups=new Map<string,{label:string;volume:number;sets:number;sessions:number}>()
 for(const p of points){const d=new Date(p.date),start=new Date(d);start.setHours(0,0,0,0);if(period==='week')start.setDate(start.getDate()-(start.getDay()+6)%7);else start.setDate(1);const key=`${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,'0')}-${String(start.getDate()).padStart(2,'0')}`,entry=groups.get(key)??{label:key,volume:0,sets:0,sessions:0};entry.volume+=p.volume;entry.sets+=p.sets;entry.sessions++;groups.set(key,entry)}
 return [...groups.values()].sort((a,b)=>a.label.localeCompare(b.label))
}
export function compareSessions(points:SessionPoint[]):{load:number;reps:number;volume:number}|null{if(points.length<2)return null;const a=points.at(-2)!,b=points.at(-1)!;return {load:b.load-a.load,reps:b.reps-a.reps,volume:b.volume-a.volume}}
export function mainHeavySet(exercise:WorkoutExercise):WorkoutSet|undefined{return exercise.sets.find(s=>s.completed&&s.type==='fallo')??exercise.sets.find(s=>s.completed&&s.type==='efectiva')}
export function compareHeavySets(history:{workout:Workout;exercise:WorkoutExercise}[]):{previous:WorkoutSet;current:WorkoutSet}|null{if(history.length<2)return null;const a=history.at(-2)!.exercise,b=history.at(-1)!.exercise;if(![a,b].every(ex=>ex.sets.some(s=>s.completed&&['fallo','rest_pause','drop'].includes(s.type))))return null;const previous=mainHeavySet(a),current=mainHeavySet(b);return previous&&current?{previous,current}:null}
