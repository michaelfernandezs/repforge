import { uid, type Exercise, type Muscle, type Routine, type RoutineExercise, type WeightMode } from './types'
const now=Date.now()
const rows:[string,Muscle,Muscle[],string,WeightMode][]=[
 ['Press de banca','Pecho',['Tríceps','Hombros'],'barra','total'],['Press inclinado con mancuernas','Pecho',['Hombros','Tríceps'],'mancuernas','por_mancuerna'],['Aperturas en polea','Pecho',[],'polea','maquina'],
 ['Dominadas','Espalda',['Bíceps'],'peso corporal','adicional'],['Jalón al pecho','Espalda',['Bíceps'],'polea','maquina'],['Remo con barra','Espalda',['Bíceps'],'barra','total'],['Remo en máquina','Espalda',['Bíceps'],'máquina','maquina'],
 ['Curl con barra','Bíceps',['Antebrazos'],'barra','total'],['Curl inclinado','Bíceps',[],'mancuernas','por_mancuerna'],['Curl en polea','Bíceps',[],'polea','maquina'],
 ['Extensión en polea','Tríceps',[],'polea','maquina'],['Press francés','Tríceps',[],'barra','total'],['Fondos','Tríceps',['Pecho'],'peso corporal','adicional'],
 ['Press militar','Hombros',['Tríceps'],'barra','total'],['Elevaciones laterales','Hombros',[],'mancuernas','por_mancuerna'],['Pájaros','Hombros',[],'mancuernas','por_mancuerna'],
 ['Sentadilla','Cuádriceps',['Glúteos','Femorales'],'barra','total'],['Prensa','Cuádriceps',['Glúteos'],'máquina','maquina'],['Extensión de piernas','Cuádriceps',[],'máquina','maquina'],
 ['Peso muerto rumano','Femorales',['Glúteos'],'barra','total'],['Curl femoral','Femorales',[],'máquina','maquina'],
 ['Hip thrust','Glúteos',['Femorales'],'barra','total'],['Patada de glúteo','Glúteos',[],'polea','maquina'],
 ['Elevación de talones','Pantorrillas',[],'máquina','maquina'],['Elevación de talones sentado','Pantorrillas',[],'máquina','maquina'],
 ['Curl de muñeca','Antebrazos',[],'barra','total'],['Agarre de granjero','Antebrazos',[],'mancuernas','por_mancuerna'],
 ['Crunch en polea','Abdomen',[],'polea','maquina'],['Plancha','Abdomen',[],'peso corporal','ninguno']]
export const seedExercises=():Exercise[]=>rows.map(([name,primary,secondary,equipment,weightMode])=>({id:uid(),name,primary,secondary,equipment,movement:'fuerza',weightMode,notes:'',machineSetup:'',increment:weightMode==='por_mancuerna'?2:2.5,favorite:false,archived:false,createdAt:now,updatedAt:now}))
export function seedRoutines(exercises:Exercise[]):Routine[]{
 const plans:[string,number,string[]][]=[['Día 1 · Pecho y deltoide anterior',1,['Press de banca','Press inclinado con mancuernas','Aperturas en polea','Press militar']],['Día 2 · Espalda y deltoide posterior',2,['Dominadas','Jalón al pecho','Remo con barra','Pájaros']],['Día 3 · Brazos y hombros',4,['Curl con barra','Curl inclinado','Extensión en polea','Press francés','Elevaciones laterales']],['Día 4 · Piernas',6,['Sentadilla','Prensa','Peso muerto rumano','Curl femoral','Elevación de talones']]]
 return plans.map(([name,day,names])=>({id:uid(),name,day,heavyDuty:false,createdAt:now,updatedAt:now,archived:false,exercises:names.map((n,i):RoutineExercise=>({id:uid(),exerciseId:exercises.find(e=>e.name===n)!.id,targetSets:3,repMin:8,repMax:12,targetRir:2,restSeconds:120,order:i}))}))
}
