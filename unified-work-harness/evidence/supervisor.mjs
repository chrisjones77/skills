// Shared bounded process lifecycle. No effects at import; explicit caller limits.
// Synchronous callbacks/I/O cannot be preempted.
export function supervise(launch,{
 signal,timeoutMs,termGraceMs,closeGraceMs,
 firstSignal='SIGTERM',sendSignal,now=()=>performance.now(),setTimer=setTimeout,clearTimer=clearTimeout,
 maxBytes,perStream=false,onData=()=>{},onStart=()=>{},onStop=()=>{},onChildClose=()=>{}
}={}){
 if(![timeoutMs,termGraceMs,closeGraceMs,maxBytes].every(n=>Number.isSafeInteger(n)&&n>0)||timeoutMs>600000||termGraceMs>10000||closeGraceMs>10000||maxBytes>65536)throw Error('process-limits-refused');
 return new Promise(resolve=>{
  let child,done=false,stopping=false,primary=null,start=now(),inSignal=false,pendingWait=null;const timers=new Set(),listeners=[],signals=[],failures=[];
  let closedWait=null,streamDeadline=null,terminationDeadline=Infinity;
  const chunks={stdout:[],stderr:[]},counts={stdout:0,stderr:0},streams={stdout:false,stderr:false};let exit={code:null,signal:null,observed:false};
  const later=(fn,ms)=>{const id=setTimer(()=>{timers.delete(id);if(!done)fn();},ms);timers.add(id);};
  const clearTimers=()=>{for(const id of timers)clearTimer(id);timers.clear();};
  const listen=(obj,name,fn)=>{obj.on(name,fn);listeners.push([obj,name,fn]);};
  const note=reason=>{primary??=reason;if(!failures.includes(reason))failures.push(reason);};
  const request=name=>{
   if(done||closedWait)return;const record={signal:name,requested:true,outcome:'failed'};signals.push(record);inSignal=true;
   try{if(Number.isSafeInteger(child?.pid)&&child.pid>0){record.outcome=sendSignal(child.pid,name)===false?'failed':'returned';}}catch{}
   finally{inSignal=false;if(pendingWait){const wait=pendingWait;pendingWait=null;finish(wait);}}
  };
  const finish=wait=>{
   if(done)return;if(inSignal){pendingWait??={...wait};return;}done=true;
   clearTimers();signal?.removeEventListener('abort',aborted);
   for(const [obj,name,fn] of listeners)obj.removeListener(name,fn);
   // Swallow late stream/process errors after detaching all stateful handlers.
   // These inert guards never mutate the finalized snapshot.
   for(const obj of [child,child?.stdin,child?.stdout,child?.stderr])if(obj)obj.on('error',lateError);
   if(!wait.waited||primary){
    for(const name of ['stdin','stdout','stderr']){
     if(streams[name])continue;
     try{child?.[name]?.destroy?.();}catch{note(name+'-cleanup');}
    }
   }
   if(!wait.waited)child?.unref?.();
   resolve({status:primary||!wait.waited?'held':'observed',primary,failures:[...failures],wait:{...wait},exit:{...exit},streams:{...streams},signals:structuredClone(signals),stdout:Buffer.concat(chunks.stdout),stderr:Buffer.concat(chunks.stderr),bytes:counts.stdout+counts.stderr});
  };
  const stop=reason=>{
   if(done)return;
   note(reason);
   const firstStop=!stopping;
   if(firstStop){
    stopping=true;
    terminationDeadline=now()+(firstSignal==='SIGTERM'?termGraceMs:0)+closeGraceMs;
    try{onStop(reason);}catch{note('stop-handler');}
   }
   if(closedWait){
    if(reason!=='cancelled')finish(closedWait);
    return;
   }
   if(!firstStop)return;
   // Arm the fallback before requesting a signal: injected and real events may
   // arrive during the call. A returned signal call is not a process wait.
   if(firstSignal==='SIGTERM')later(()=>{later(()=>finish({code:null,signal:null,waited:false}),closeGraceMs);request('SIGKILL');},termGraceMs);
   else later(()=>finish({code:null,signal:null,waited:false}),closeGraceMs);
   request(firstSignal);
  };
  const aborted=()=>stop('cancelled');
  if(signal?.aborted){note('cancelled');finish({code:null,signal:null,waited:false});return;}
  try{child=launch();if(!child?.stdout||!child?.stderr||!child?.on)throw Error('spawn');}
  catch{note('spawn-error');finish({code:null,signal:null,waited:false});return;}
  later(()=>stop('deadline'),timeoutMs);signal?.addEventListener('abort',aborted,{once:true});
  listen(child,'error',()=>stop('spawn-error'));
  listen(child,'exit',(code,sig)=>{if(!done)exit={code,signal:sig,observed:true};});
  // Node can deliver child close inside its own pipe-close listener, before
  // our listener on that pipe runs. Preserve the wait while collecting both.
  const streamTimeout=()=>{
   const current=now();
   if(current<streamDeadline){later(streamTimeout,Math.ceil(streamDeadline-current));return;}
   stop(current-start>=timeoutMs?'deadline':'stream-close-timeout');
  };
  listen(child,'close',(code,sig)=>{
   if(done||closedWait)return;
   closedWait={code,signal:sig,waited:true};
   const closedAt=now();
   try{onChildClose();}catch{note('close-handler');}
   if(closedAt-start>=timeoutMs)note('deadline');
   else if(primary==='cancelled'&&closedAt>=terminationDeadline)note('termination-timeout');
   const cancellationOnly=primary==='cancelled'&&failures.length===1;
   if((primary&&!cancellationOnly)||(streams.stdout&&streams.stderr)){finish(closedWait);return;}
   // The direct wait is known. Replace termination timers with a pipe-only
   // deadline so an old escalation cannot signal or finalize an unknown wait.
   clearTimers();
   streamDeadline=Math.min(closedAt+closeGraceMs,start+timeoutMs,terminationDeadline);
   streamTimeout();
  });
  if(child.stdin)listen(child.stdin,'error',()=>stop('stdin-stream'));
  for(const name of ['stdout','stderr']){
   const stream=child[name];listen(stream,'close',()=>{
    if(done)return;
    if(streamDeadline!==null&&now()>=streamDeadline){streamTimeout();return;}
    streams[name]=true;
    if(closedWait&&streams.stdout&&streams.stderr)finish(closedWait);
   });listen(stream,'error',()=>stop(name+'-stream'));
   listen(stream,'data',value=>{
    if(done)return;const b=Buffer.from(value),remaining=Math.max(0,maxBytes-(perStream?counts[name]:counts.stdout+counts.stderr)),kept=b.subarray(0,remaining);
    if(kept.length)chunks[name].push(Buffer.from(kept));counts[name]+=kept.length;
    try{onData(name,kept,child,{stop,request});}catch{stop(name+'-retention');}
    if(b.length>remaining)stop('output-cap');
   });
  }
  if(signal?.aborted)aborted();
  if(!done&&!stopping)try{onStart(child,{stop,request});}catch{stop('input-failure');}
 });
}
const lateError=()=>{};
