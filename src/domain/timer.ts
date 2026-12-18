export interface TimerState {endsAt:number;remainingMs:number;paused:boolean;initialMs?:number}
export function startTimer(seconds:number,now=Date.now()):TimerState{const ms=Math.max(0,seconds*1000);return {endsAt:now+ms,remainingMs:ms,paused:false,initialMs:ms}}
export function timeLeft(timer:TimerState,now=Date.now()):number{return Math.max(0,timer.paused?timer.remainingMs:timer.endsAt-now)}
export function pauseTimer(timer:TimerState,now=Date.now()):TimerState{return {...timer,remainingMs:timeLeft(timer,now),paused:true}}
export function resumeTimer(timer:TimerState,now=Date.now()):TimerState{const ms=timeLeft(timer,now);return {...timer,endsAt:now+ms,remainingMs:ms,paused:false}}
export function adjustTimer(timer:TimerState,seconds:number,now=Date.now()):TimerState{const ms=Math.max(0,timeLeft(timer,now)+seconds*1000);return {...timer,endsAt:now+ms,remainingMs:ms,paused:timer.paused}}
export function restartTimer(timer:TimerState,now=Date.now()):TimerState{const ms=timer.initialMs??timer.remainingMs;return {...timer,endsAt:now+ms,remainingMs:ms,paused:false}}
