// Fictional only: no native launch, network, installation or qualifier execution.
import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {supervise} from '../supervisor.mjs';
function fixture(){
 let time=0,id=0;const timers=new Map(),child=new EventEmitter();child.pid=42;child.stdout=new PassThrough();child.stderr=new PassThrough();child.stdin=new PassThrough();child.unref=()=>{};
 return {child,timers,now:()=>time,setTimer:(fn,delay)=>{timers.set(++id,{fn,at:time+delay});return id;},clearTimer:id=>timers.delete(id),advance(ms){const end=time+ms;while(true){const entry=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!entry||entry[1].at>end)break;time=entry[1].at;timers.delete(entry[0]);entry[1].fn();}time=end;}};
}
function start(f,extra={}){return supervise(()=>f.child,{...f,timeoutMs:10,termGraceMs:2,closeGraceMs:3,sendSignal:()=>true,maxBytes:65536,...extra});}
test('successful stdout and exit without close remain unknown; late close cannot rewrite final result',async()=>{
 const f=fixture(),p=start(f);f.child.stdout.write('{"status":"controls-passed"}');f.child.emit('exit',0,null);f.advance(15);const r=await p;
 assert.equal(r.status,'held');assert.equal(r.wait.waited,false);assert.deepEqual(r.exit,{code:0,signal:null,observed:true});assert.equal(r.primary,'deadline');assert.equal(r.signals.length,2);
 const before=JSON.stringify(r);f.child.emit('close',0,null);f.child.stdout.emit('data',Buffer.from('late'));assert.equal(JSON.stringify(r),before);assert.equal(f.timers.size,0);assert.equal(f.child.listenerCount('close'),0);
});
test('failed TERM and KILL calls are retained independently from unknown wait',async()=>{
 const f=fixture(),p=start(f,{sendSignal:()=>{throw Error('private');}});f.advance(15);const r=await p;assert.deepEqual(r.signals.map(x=>[x.signal,x.outcome]),[['SIGTERM','failed'],['SIGKILL','failed']]);assert.equal(r.wait.waited,false);assert.ok(!JSON.stringify(r).includes('private'));
});
test('spawn throw and asynchronous spawn error finalize without success',async()=>{
 const f=fixture();const a=await supervise(()=>{throw Error('private');},{...f,timeoutMs:10,termGraceMs:2,closeGraceMs:3,maxBytes:65536});assert.equal(a.primary,'spawn-error');assert.equal(a.wait.waited,false);assert.equal(f.timers.size,0);
 const g=fixture(),p=start(g);g.child.emit('error',Error('private'));g.advance(5);const b=await p;assert.equal(b.primary,'spawn-error');assert.equal(b.wait.waited,false);
});
test('stream failures, retention failure and overflow preserve bounded partial bytes and primary cause',async()=>{
 for(const kind of ['stream','retention','overflow']){
  const f=fixture(),p=start(f,{maxBytes:4,onData:()=>{if(kind==='retention')throw Error('disk');}});
  f.child.stdout.write('abc');if(kind==='stream')f.child.stderr.emit('error',Error('secret'));if(kind==='overflow')f.child.stdout.write('def');f.advance(5);const r=await p;
  assert.equal(r.status,'held');assert.ok(r.stdout.length<=4);assert.equal(r.primary,kind==='stream'?'stderr-stream':kind==='retention'?'stdout-retention':'output-cap');assert.equal(f.timers.size,0);
 }
});
test('close is observed separately from stream closure, and cancellation is held',async()=>{
 const f=fixture(),c=new AbortController(),p=start(f,{signal:c.signal});c.abort();f.child.emit('exit',null,'SIGTERM');f.child.emit('close',null,'SIGTERM');f.advance(3);const r=await p;assert.equal(r.wait.waited,true);assert.equal(r.primary,'cancelled');assert.equal(r.streams.stdout,false);assert.equal(f.timers.size,0);
});
test('synchronous close during signal request retains the eventual signal-call outcome',async()=>{
 const f=fixture(),controller=new AbortController();const p=start(f,{signal:controller.signal,sendSignal:()=>{f.child.emit('close',null,'SIGTERM');f.child.stdout.emit('close');f.child.stderr.emit('close');return true;}});controller.abort();const r=await p;assert.equal(r.signals[0].outcome,'returned');assert.equal(r.primary,'cancelled');assert.equal(f.timers.size,0);
});
test('cancellation during launch is held and prevents input startup',async()=>{
 const f=fixture(),controller=new AbortController();let starts=0;
 const p=supervise(()=>{controller.abort();return f.child;},{...f,timeoutMs:10,termGraceMs:2,closeGraceMs:3,maxBytes:65536,signal:controller.signal,sendSignal:()=>true,onStart:()=>{starts++;}});f.child.stdout.emit('close');f.child.stderr.emit('close');f.child.emit('close',0,null);const r=await p;assert.equal(r.primary,'cancelled');assert.equal(r.status,'held');assert.equal(starts,0);
});
test('child close can precede either final pipe close without losing evidence',async()=>{
 for(const last of ['stdout','stderr']){
  const f=fixture(),p=start(f);
  f.child[last==='stdout'?'stderr':'stdout'].emit('close');
  f.child.emit('exit',0,null);
  f.child.emit('close',0,null);
  f.advance(1);
  f.child[last].emit('close');
  const r=await p;
  assert.equal(r.status,'observed');
  assert.deepEqual(r.streams,{stdout:true,stderr:true});
  assert.deepEqual(r.signals,[]);
  assert.equal(f.timers.size,0);
 }
});
test('missing pipe close holds with known child wait and immutable partial evidence',async()=>{
 const f=fixture(),p=start(f);
 f.child.stdout.write('partial');f.child.stderr.emit('close');
 f.child.emit('exit',0,null);f.child.emit('close',0,null);
 f.advance(3);
 const r=await p;
 assert.equal(r.primary,'stream-close-timeout');
 assert.equal(f.child.stdout.destroyed,true);
 assert.equal(r.status,'held');assert.deepEqual(r.wait,{code:0,signal:null,waited:true});
 assert.equal(r.stdout.toString(),'partial');assert.deepEqual(r.signals,[]);
 f.child.stdout.emit('close');assert.deepEqual(r.streams,{stdout:false,stderr:true});
 assert.equal(f.timers.size,0);
});

test('absolute deadline takes precedence for timer and pipe callbacks at the boundary',async()=>{
 for(const first of ['timer','pipe']){
  let clock=0;
  const f=fixture(),p=start(f,{now:()=>clock});
  clock=9;f.advance(9);f.child.emit('close',0,null);
  clock=10;
  if(first==='pipe')f.child.stdout.emit('close');
  else f.advance(1);
  const r=await p;
  assert.equal(r.primary,'deadline');
  assert.deepEqual(r.wait,{code:0,signal:null,waited:true});
  assert.deepEqual(r.signals,[]);
  assert.equal(f.timers.size,0);
 }
});
test('early settlement timer leaves a fractional interval for the last pipe',async()=>{
 const f=fixture();
 let clock=0;
 const p=start(f,{now:()=>clock});
 clock=8.25;f.advance(8);f.child.stderr.emit('close');f.child.emit('close',0,null);
 clock=9.9;
 const [id,timer]=[...f.timers].at(-1);
 f.timers.delete(id);timer.fn();
 f.child.stdout.emit('close');
 const r=await p;
 assert.equal(r.status,'observed');assert.deepEqual(r.streams,{stdout:true,stderr:true});
 assert.equal(f.timers.size,0);
});

test('cancelled review retains stderr close after the child wait',async()=>{
 const f=fixture(),controller=new AbortController();
 const p=start(f,{signal:controller.signal});
 f.child.stderr.write('fictional review prompt\n');
 f.child.stdout.emit('close');
 controller.abort();
 f.child.emit('exit',3,null);
 f.child.emit('close',3,null);
 f.advance(2);
 f.child.stderr.emit('close');
 const r=await p;
 assert.equal(r.status,'held');
 assert.deepEqual(r.failures,['cancelled']);
 assert.equal(r.primary,'cancelled');
 assert.deepEqual(r.wait,{code:3,signal:null,waited:true});
 assert.deepEqual(r.exit,{code:3,signal:null,observed:true});
 assert.deepEqual(r.streams,{stdout:true,stderr:true});
 assert.equal(r.stderr.toString(),'fictional review prompt\n');
 assert.deepEqual(r.signals,[{signal:'SIGTERM',requested:true,outcome:'returned'}]);
 assert.equal(f.timers.size,0);
});

test('cancelled review keeps its known wait when stderr never closes after escalation',async()=>{
 const f=fixture(),controller=new AbortController();
 const p=start(f,{signal:controller.signal});
 f.child.stdout.emit('close');controller.abort();
 f.advance(4); // TERM at 0, KILL at 2, original stop window ends at 5.
 f.child.emit('exit',3,null);f.child.emit('close',3,null);
 f.advance(1);
 const r=await p;
 assert.equal(r.status,'held');assert.equal(r.primary,'cancelled');
 assert.deepEqual(r.failures,['cancelled','stream-close-timeout']);
 assert.deepEqual(r.wait,{code:3,signal:null,waited:true});
 assert.deepEqual(r.signals.map(s=>s.signal),['SIGTERM','SIGKILL']);
 assert.equal(f.child.stderr.destroyed,true);
 f.child.stderr.emit('close');
 assert.deepEqual(r.streams,{stdout:true,stderr:false});
 assert.equal(f.timers.size,0);
});

test('cancellation during pipe settlement preserves the job deadline',async()=>{
 const f=fixture(),controller=new AbortController();
 const p=start(f,{signal:controller.signal});
 f.advance(9);f.child.emit('close',3,null);controller.abort();
 f.advance(1);
 const r=await p;
 assert.deepEqual(r.failures,['cancelled','deadline']);
 assert.deepEqual(r.wait,{code:3,signal:null,waited:true});
 assert.deepEqual(r.signals,[]);
 assert.equal(f.timers.size,0);
});

test('a delayed cancellation wait records the expired termination window even with both pipes closed',async()=>{
 for(const closedAt of [5,6]){
  let clock=0;
  const f=fixture(),controller=new AbortController(),p=start(f,{signal:controller.signal,now:()=>clock});
  controller.abort();
  clock=closedAt;
  // Ready callbacks can run before an overdue termination timer.
  f.child.stdout.emit('close');f.child.stderr.emit('close');
  f.child.emit('exit',3,null);f.child.emit('close',3,null);
  const r=await p;
  assert.equal(r.status,'held');assert.equal(r.primary,'cancelled');
  assert.deepEqual(r.failures,['cancelled','termination-timeout']);
  assert.deepEqual(r.wait,{code:3,signal:null,waited:true});
  assert.deepEqual(r.streams,{stdout:true,stderr:true});
  assert.deepEqual(r.signals.map(s=>s.signal),['SIGTERM']);
  assert.equal(f.timers.size,0);
 }
});
