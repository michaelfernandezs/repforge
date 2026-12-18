export const muscles = ['Pecho','Espalda','Bíceps','Tríceps','Hombros','Cuádriceps','Femorales','Glúteos','Pantorrillas','Antebrazos','Abdomen'] as const
export type Muscle = typeof muscles[number]
export type WeightMode = 'total'|'por_lado'|'por_mancuerna'|'maquina'|'adicional'|'asistencia'|'ninguno'
export type SetType = 'calentamiento'|'aproximacion'|'efectiva'|'fallo'|'drop'|'rest_pause'
export interface Exercise { id:string; name:string; primary:Muscle; secondary:Muscle[]; equipment:string; movement:string; weightMode:WeightMode; notes:string; machineSetup:string; increment:number; barWeight?:number; favorite:boolean; archived:boolean; createdAt:number; updatedAt:number }
export interface RoutineExercise { id:string; exerciseId:string; targetSets:number; repMin:number; repMax:number; targetRir:number; restSeconds:number; increment?:number; supersetId?:string; order:number }
export interface Routine { id:string; name:string; day?:number; heavyDuty:boolean; exercises:RoutineExercise[]; createdAt:number; updatedAt:number; archived:boolean }
export interface WorkoutSet { id:string; type:SetType; weight:number|null; reps:number|null; rir:number|null; rpe:number|null; restSeconds:number|null; notes:string; quality:number|null; completed:boolean; completedAt?:number }
export interface WorkoutExercise { id:string; exerciseId:string; name:string; primary:Muscle; secondary:Muscle[]; weightMode:WeightMode; equipment:string; increment:number; barWeight?:number; supersetId?:string; targetMin:number; targetMax:number; targetRir:number; restSeconds:number; order:number; sets:WorkoutSet[] }
export interface Workout { id:string; routineId?:string; name:string; startedAt:number; endedAt?:number; status:'active'|'done'; exercises:WorkoutExercise[]; activeExerciseId?:string; activeSetId?:string; notes:string; energy?:number; sleepHours?:number; feeling?:number; timer?:{endsAt:number;remainingMs:number;paused:boolean;initialMs?:number}; updatedAt:number }
export interface Settings { id:'main'; unit:'kg'|'lb'; theme:'dark'|'light'; defaultRest:number; backupReminderAt?:number }
export interface Backup { schemaVersion:number; exportedAt:string; exercises:Exercise[]; routines:Routine[]; workouts:Workout[]; settings:Settings[] }
export const uid = () => crypto.randomUUID()
export const makeSet = (type:SetType='efectiva'):WorkoutSet => ({id:uid(),type,weight:null,reps:null,rir:null,rpe:null,restSeconds:null,notes:'',quality:null,completed:false})
