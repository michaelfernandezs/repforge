import { exportData } from './store'
export function downloadFile(name:string,content:string,type:string):void{const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
export async function downloadBackup(reason:string):Promise<void>{const b=await exportData();downloadFile(`repforge-previo-${reason}-${Date.now()}.json`,JSON.stringify(b),'application/json')}
