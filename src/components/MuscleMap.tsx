import type { Muscle } from '../domain/types'
type Shape={muscle:Muscle;points:string}
const front:Shape[]=[
 {muscle:'Hombros',points:'26,52 39,46 43,65 31,71'}, {muscle:'Hombros',points:'61,46 74,52 69,71 57,65'},
 {muscle:'Pecho',points:'40,53 60,53 62,80 50,86 38,80'},
 {muscle:'Bíceps',points:'26,72 35,72 33,103 25,103'}, {muscle:'Bíceps',points:'65,72 74,72 75,103 67,103'},
 {muscle:'Antebrazos',points:'24,105 33,105 29,141 20,141'}, {muscle:'Antebrazos',points:'67,105 76,105 80,141 71,141'},
 {muscle:'Abdomen',points:'41,88 59,88 58,119 42,119'},
 {muscle:'Cuádriceps',points:'39,132 49,132 48,191 34,191'}, {muscle:'Cuádriceps',points:'51,132 61,132 66,191 52,191'},
 {muscle:'Pantorrillas',points:'35,197 47,197 45,243 36,243'}, {muscle:'Pantorrillas',points:'53,197 65,197 64,243 55,243'}]
const back:Shape[]=[
 {muscle:'Hombros',points:'26,52 39,46 42,65 31,71'}, {muscle:'Hombros',points:'61,46 74,52 69,71 58,65'},
 {muscle:'Espalda',points:'39,54 61,54 63,111 50,120 37,111'},
 {muscle:'Tríceps',points:'26,73 35,73 33,105 25,105'}, {muscle:'Tríceps',points:'65,73 74,73 75,105 67,105'},
 {muscle:'Antebrazos',points:'24,107 33,107 29,141 20,141'}, {muscle:'Antebrazos',points:'67,107 76,107 80,141 71,141'},
 {muscle:'Glúteos',points:'38,121 62,121 64,146 50,154 36,146'},
 {muscle:'Femorales',points:'36,155 49,155 47,191 34,191'}, {muscle:'Femorales',points:'51,155 64,155 66,191 53,191'},
 {muscle:'Pantorrillas',points:'35,197 47,197 45,243 36,243'}, {muscle:'Pantorrillas',points:'53,197 65,197 64,243 55,243'}]
export default function MuscleMap({selected,onSelect}:{selected:Muscle;onSelect:(m:Muscle)=>void}){return <div className="row" style={{justifyContent:'space-around',margin:'14px 0'}}>{([['Frente',front],['Espalda',back]] as const).map(([label,shapes])=><div key={label} style={{textAlign:'center'}}><svg viewBox="0 0 100 260" width="120" height="270" role="img" aria-label={`Mapa muscular ${label.toLowerCase()}`}><circle cx="50" cy="24" r="15" fill="var(--line)"/>{shapes.map((s,i)=><g key={i} role="button" tabIndex={0} aria-label={s.muscle} onClick={()=>onSelect(s.muscle)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(s.muscle)}}} style={{cursor:'pointer'}}><polygon points={s.points} fill={s.muscle===selected?'#a3e635':'#526453'} stroke="var(--bg)" strokeWidth="1.5"/><title>{s.muscle}</title></g>)}</svg><div className="small muted">{label}</div></div>)}</div>}
