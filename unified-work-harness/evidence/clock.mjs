// Clock sampling only; no timers, launch or host qualification.
import {check} from './encoding.mjs';
const requireValue=check;
const runtimeFailure=()=>Error('review-clock-failure');
export class SessionClock {
 constructor({wall=Date.now,mono=()=>process.hrtime.bigint()}={}){
  this.wall=wall;this.mono=mono;this.startWall=wall();this.startMono=mono();
  requireValue(Number.isSafeInteger(this.startWall)&&typeof this.startMono==='bigint'&&this.startMono>=0n&&String(this.startMono).length<=30);
  this.lastWall=this.startWall;this.lastMono=this.startMono;this.maxDeviation=0;this.failed=null;
 }
 sample(){
  if(this.failed)throw this.failed;
  try{const wall=this.wall(),mono=this.mono();requireValue(Number.isSafeInteger(wall)&&typeof mono==='bigint'&&mono>=this.lastMono&&wall>=this.lastWall);
   const elapsed=Number(mono-this.startMono)/1e6,deviation=Math.abs(wall-this.startWall-elapsed);
   requireValue(Number.isFinite(elapsed)&&deviation<=1000);this.maxDeviation=Math.max(this.maxDeviation,Math.ceil(deviation));
   if(elapsed>=330000||wall-this.startWall>=331000)throw runtimeFailure();
   this.lastWall=wall;this.lastMono=mono;return {wall,mono};
  }catch(error){this.failed=error;throw error;}
 }
}
