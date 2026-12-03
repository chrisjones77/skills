import './evidence/tests/encoding.test.mjs';
import './evidence/tests/evidence.test.mjs';
import './evidence/tests/report.test.mjs';
import './evidence/tests/host.test.mjs';
import './evidence/tests/response.test.mjs';
import './evidence/tests/learning.test.mjs';
import './evidence/tests/supervision.test.mjs';
import './evidence/tests/cli.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {reviewHistory,hashRaw,encode,SessionClock,evaluateCase,validateReport} from './evidence-review.mjs';
import {supervise} from './evidence/supervisor.mjs';
import {loadCase} from './evidence/tests/support.mjs';
const H='a'.repeat(64),OTHER='b'.repeat(64),AT='2026-01-01T00:00:00.000Z';
function history(mutate=()=>{}){
 const a={schema:'uwh.history.disposition.v1',record_id:'prior',created_at:AT,scope_key:OTHER,owner:'Fictional owner',review_due_at:'2026-01-02T00:00:00.000Z',execution_authorized:false,capture_id:null,workflow_sha256:H,declaration_sha256:H,actor:'Fictional owner',decision_source:'fictional-chat',state:'deferred',decision_at:AT,human_use_at:null,evidence_challenge:null,evidence:[],session_id:null,report_sha256:null,prior:'none',holds:['owner-deferred'],reconciliation:null,limitations:'Fictional unsigned record',invalidators:[],fresh_until:null};
 const b={...a,record_id:'next',scope_key:H,state:'accepted',capture_id:'11111111-1111-4111-8111-111111111111',human_use_at:AT,fresh_until:'2026-01-01T00:05:00.000Z',evidence_challenge:H,session_id:'fictional-session',report_sha256:H,holds:[]};
 b.evidence=[['observation','observation'],['receipt','capture'],['assessment','assessment'],['execution','execution']].map(([slot,kind])=>({slot,schema:'uwh.history.'+kind+'.v1',sha256:H,bytes:100}));
 const bytes=r=>JSON.stringify(r)+'\n';b.prior=hashRaw(bytes(a));b.reconciliation={prior:b.prior,scope_key:OTHER,owner_ref:'fictional-owner-reference',addressed_holds:['owner-deferred']};
 const records=[a,b],d={owner:a.owner,scope_key:H,created_at:AT,history:{complete:true,authority_ref:'fictional-history',reconciliation:null}};
 mutate({a,b,records,d});return Buffer.from(JSON.stringify({schema:'uwh.history.case.v1',declaration:d,expected_tip:hashRaw(bytes(b)),records:records.map(r=>({content_utf8:bytes(r),sha256:hashRaw(bytes(r))}))}));
}
test('portable evidence keeps synthetic support separate from execution authority',()=>{for(let n=1;n<=18;n++){const r=evaluateCase(loadCase('AT-'+String(n).padStart(2,'0')));validateReport(r);assert.equal(r.synthetic,true);assert.equal(r.execution_authorized,false);assert.equal(r.human_acceptance,'not_established');}});
test('portable history preserves reconciled scope transitions and original holds',()=>{const r=reviewHistory(history());assert.deepEqual(r.reasons,[]);assert.ok(r.results[0].reasons.includes('owner-deferred'));assert.equal(r.historical,'accepted');assert.equal(r.current_use,'hold');assert.equal(r.human_acceptance,'not-established');});
test('portable history keeps missing conflicting and unreconciled evidence held',()=>{
 for(const edit of [({b})=>b.reconciliation=null,({b})=>b.reconciliation.owner_ref=null,({b})=>b.reconciliation.scope_key=H,({b})=>b.prior='c'.repeat(64),({a,records})=>records.push({...a,limitations:'conflicting bytes'}),({d})=>d.history.complete=false])assert.ok(reviewHistory(history(edit)).reasons.length);
 const input=JSON.parse(history());input.records[0].content_utf8+=' ';assert.throws(()=>reviewHistory(Buffer.from(JSON.stringify(input))));
 const extra=JSON.parse(history());extra.records.push(...extra.records);assert.ok(reviewHistory(Buffer.from(JSON.stringify(extra))).reasons.includes('history-duplicate'));
});
test('portable history never reconciles an unknown original decision time',()=>{
 const r=reviewHistory(history(({a,b,d})=>{
  a.decision_at=null;b.prior=hashRaw(JSON.stringify(a)+'\n');b.reconciliation.prior=b.prior;
  b.reconciliation.addressed_holds.push('history-attribution-missing');
  d.history.reconciliation={prior:hashRaw(JSON.stringify(b)+'\n'),scope_key:b.scope_key,owner_ref:'fictional-confirmation',addressed_holds:['history-attribution-missing']};
 }));
 assert.ok(r.reasons.includes('history-attribution-missing'),'structural uncertainty must survive both reconciliations');
 assert.ok(!r.reasons.includes('history-predecessor-missing'));
 assert.equal(r.current_use,'hold');
});
test('portable history records a new deferred confirmation without inventing a native session',()=>{
 const r=reviewHistory(history(({a,b,records})=>{
  Object.assign(b,a,{record_id:'confirmed',scope_key:H,prior:'none',decision_source:'fictional-new-confirmation'});
  records.splice(0,1);
 }));
 assert.deepEqual(r.reasons,['owner-deferred']);assert.equal(r.historical,'deferred');assert.equal(r.current_use,'hold');
});
test('portable history keeps an indexed unknown ancestor held after a new confirmation',()=>{
 const r=reviewHistory(history(({a,b})=>{
  a.decision_at=null;const prior=hashRaw(JSON.stringify(a)+'\n');
  Object.assign(b,a,{record_id:'confirmed',scope_key:H,decision_at:AT,decision_source:'fictional-new-confirmation',prior,reconciliation:{prior,scope_key:OTHER,owner_ref:'fictional-confirmation',addressed_holds:['owner-deferred','history-attribution-missing']}});
 }));
 assert.ok(r.reasons.includes('history-attribution-missing'));assert.ok(r.reasons.includes('owner-deferred'));
 assert.ok(!r.reasons.includes('history-predecessor-missing'));assert.equal(r.current_use,'hold');
});
test('portable clock latches rollback and original deadline',()=>{
 let wall=10000,mono=0n;const c=new SessionClock({wall:()=>wall,mono:()=>mono});wall+=100;mono+=100000000n;c.sample();wall--;assert.throws(()=>c.sample());wall+=1000;mono+=1000000000n;assert.throws(()=>c.sample());
 wall=10000;mono=0n;const expired=new SessionClock({wall:()=>wall,mono:()=>mono});wall+=330000;mono+=330000000000n;assert.throws(()=>expired.sample());
});
function processFixture(){let now=0,id=0;const timers=new Map(),child=new EventEmitter();child.pid=123;child.stdout=new PassThrough();child.stderr=new PassThrough();child.stdin=new PassThrough();child.unref=()=>{};return {child,timers,now:()=>now,setTimer:(fn,delay)=>{timers.set(++id,{fn,at:now+delay});return id;},clearTimer:n=>timers.delete(n),advance(ms){const end=now+ms;while(true){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn();}now=end;}};}
const run=f=>supervise(()=>f.child,{...f,timeoutMs:10,termGraceMs:2,closeGraceMs:3,maxBytes:16,sendSignal:()=>false});
test('portable supervision retains unknown wait despite success-looking stdout',async()=>{const f=processFixture(),p=run(f);f.child.stdout.write('success');f.child.emit('exit',0,null);f.advance(15);const r=await p;assert.equal(r.wait.waited,false);assert.equal(r.status,'held');assert.equal(r.exit.observed,true);assert.equal(r.signals.length,2);assert.ok(r.signals.every(s=>s.outcome==='failed'));f.child.emit('close',0,null);assert.equal(r.wait.waited,false);assert.equal(f.timers.size,0);});
test('portable supervision distinguishes known wait from missing stream closure',async()=>{const f=processFixture(),p=run(f);f.child.emit('close',0,null);f.advance(3);const r=await p;assert.equal(r.wait.waited,true);assert.equal(r.status,'held');assert.equal(r.primary,'stream-close-timeout');assert.equal(r.streams.stdout,false);});
test('portable supervision observes complete fictional process only with both streams',async()=>{const f=processFixture(),p=run(f);f.child.stdout.emit('close');f.child.stderr.emit('close');f.child.emit('exit',0,null);f.child.emit('close',0,null);const r=await p;assert.equal(r.wait.waited,true);assert.equal(r.status,'observed');assert.equal(r.primary,null);});
