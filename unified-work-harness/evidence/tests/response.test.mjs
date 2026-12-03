import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCase,recordRef} from '../evaluate.mjs';
import {renderReport,validateReport} from '../report.mjs';
import {hashRaw} from '../encoding.mjs';
import {loadCase,loadExpected,editRecord} from './support.mjs';
const policy=c=>c.records.find(r=>r.kind==='response-policy');
const finding=r=>r.response_findings[0];
function traceEdit(c,mutate){const a=c.artifacts[0],old=a.sha256,t=JSON.parse(a.content_utf8);mutate(t);a.content_utf8=JSON.stringify(t);a.sha256=hashRaw(a.content_utf8);for(const r of c.records)editRecord(c,r,x=>{function replace(v){if(!v||typeof v!=='object')return;if(v.sha256===old&&v.digest_scope==='raw-utf8')v.sha256=a.sha256;else Object.values(v).forEach(replace);}replace(x);});}
for(const id of ['AT-13','AT-14'])test(id+' matches independent hypothetical review oracle',()=>{
 const c=loadCase(id),before=JSON.stringify(c),e=loadExpected(id),r=evaluateCase(c);validateReport(r);for(const [name,want] of Object.entries(e.policies)){const row=r.response_findings.find(x=>x.policy.id===name);assert.ok(row);assert.equal(row.qualification,want.qualification);assert.equal(row.recording.effective,want.recording);assert.equal(row.execution_authorized,false);}
 if(e.scenarios)for(const [id,want] of Object.entries(e.scenarios)){const actual=finding(r).scenarios.find(x=>x.id===id);assert.ok(actual);assert.deepEqual([actual.effective_disposition,actual.stop,actual.recovery,actual.attempts.length],[want.disposition,want.stop,want.recovery,want.consumed]);}
 assert.equal(JSON.stringify(c),before);assert.equal(r.execution_authorized,false);assert.equal(r.human_acceptance,'not_established');
});
for(const [name,mutate] of [
 ['authority',c=>policy(c).payload.authority_refs=policy(c).payload.authority_refs.filter(x=>!x.id.endsWith('response-authority'))],
 ['capacity',c=>editRecord(c,c.records.find(x=>x.key.id==='bounded-response-capacity'),x=>x.payload.value=false)],
 ['enforcement',c=>policy(c).payload.enforcement_point=' '],
 ['bypass',c=>policy(c).payload.bypass_assumptions=[]],
 ['applicability',c=>editRecord(c,c.records.find(x=>x.key.id==='bounded-response-applicability'),x=>x.payload.value=false)],
 ['recovery authority',c=>policy(c).payload.correction.recovery_authority=[]],
 ['stop coverage',c=>policy(c).payload.correction.stop_rules=['no-progress']],
 ['wrong policy scope',c=>editRecord(c,c.records.find(x=>x.key.id==='bounded-response-capacity'),x=>x.payload.subject.namespace='other-policy')],
 ['expired authority',c=>editRecord(c,c.records.find(x=>x.key.id==='bounded-response-response-authority'),x=>x.payload.observed_at='2026-11-16T11:58:00.000Z')],
 ['missing promise',c=>c.records=c.records.filter(x=>x.kind!=='promise')],
 ['missing trace bytes',c=>c.artifacts=[]],
 ['stale trace observation',c=>editRecord(c,c.records.find(x=>x.key.id==='bounded-response-paper-trace'),x=>x.payload.observed_at='2026-11-16T11:58:00.000Z')]
])test('hypothetical proposal holds on '+name,()=>{const c=loadCase('AT-14');mutate(c);const r=evaluateCase(c);validateReport(r);assert.equal(finding(r).qualification,'unqualified');assert.equal(r.execution_authorized,false);});
test('urgent route cannot clear required recording failure or grant action',()=>{const r=evaluateCase(loadCase('AT-13')),row=r.response_findings.find(x=>x.policy.id==='required-recording');assert.equal(row.urgent.authority,'declared');assert.equal(row.urgent.execution_authorized,false);assert.equal(row.qualification,'unqualified');assert.ok(row.defects.includes('recording-required'));});
test('uncertain effect preserves consumed attempt despite claimed target reached',()=>{const c=loadCase('AT-14');traceEdit(c,t=>{t.scenarios[0].attempts[0].effect='unknown';});const r=evaluateCase(c);validateReport(r);const s=finding(r).scenarios[0];assert.equal(s.declared_outcome,'target-reached');assert.equal(s.attempts.length,1);assert.equal(s.effective_disposition,'indeterminate');assert.equal(s.stop,'unknown-effect');assert.equal(s.recovery,'reconcile');assert.equal(finding(r).qualification,'unqualified');});
test('exact exhaustion equality is retained; overflow is unresolved and never truncates attempts',()=>{const c=loadCase('AT-14'),good=finding(evaluateCase(c)).scenarios.find(x=>x.declared_outcome==='exhausted');assert.equal(good.attempts.length,3);assert.equal(good.effective_disposition,'exhausted');traceEdit(c,t=>t.scenarios[6].attempts.push({id:'extra-consumed',effect:'known'}));const r=evaluateCase(c);validateReport(r);const bad=finding(r).scenarios[6];assert.equal(bad.attempts.length,4);assert.equal(bad.effective_disposition,'indeterminate');assert.ok(bad.defects.includes('budget-exceeded'));});
for(const [name,mutate] of [
 ['wrong resource unit',t=>t.scenarios[0].resource_unit='other-unit'],
 ['future assessment',t=>t.scenarios[0].assessed_at='2026-11-16T12:01:00.000Z'],
 ['assessment after observation',t=>t.scenarios[0].assessed_at='2026-11-16T12:00:25.000Z'],
 ['false applicability on success',t=>t.scenarios[0].applicable=false],
 ['unknown effect without unknown attempt',t=>t.scenarios[7].attempts[0].effect='known'],
 ['wrong stop',t=>t.scenarios[2].stop='target-reached'],
 ['wrong recovery',t=>t.scenarios[7].recovery='none'],
 ['exhaustion before limit',t=>{t.scenarios[6].attempts=[];t.scenarios[6].elapsed_seconds=1;t.scenarios[6].resource_used=1;}]
])test('trace inconsistency remains visible: '+name,()=>{const c=loadCase('AT-14');traceEdit(c,mutate);const r=evaluateCase(c);validateReport(r);assert.equal(finding(r).qualification,'unqualified');assert.ok(finding(r).scenarios.some(x=>x.effective_disposition==='indeterminate'));});
test('trace selector, promise, duplicate IDs and assessor are checked without diagnostics leaking content',()=>{
 for(const mutate of [t=>t.policy.id='wrong',t=>t.promise.sha256='0'.repeat(64),t=>t.scenarios[1].id=t.scenarios[0].id,t=>t.scenarios[0].attempts.push({...t.scenarios[0].attempts[0]}),t=>t.scenarios[0].assessor='CANARY INVALID ASSESSOR']){const c=loadCase('AT-14');traceEdit(c,mutate);const r=evaluateCase(c);validateReport(r);assert.equal(finding(r).qualification,'unqualified');assert.ok(!renderReport(r,'text').includes('CANARY INVALID ASSESSOR'));}
});
test('conflicting policy identity and duplicate competing evidence slot remain unresolved',()=>{
 for(const kind of ['policy','slot']){const c=loadCase('AT-14');if(kind==='policy'){const p=structuredClone(policy(c));p.payload.expected_measure='Different hypothetical measure';c.records.push(p);}else{const o=structuredClone(c.records.find(x=>x.key.id==='bounded-response-capacity'));o.key.id='second-capacity';o.payload.sequence=99;c.records.push(o);policy(c).payload.authority_refs.push(recordRef(o));}const r=evaluateCase(c);validateReport(r);assert.equal(finding(r).qualification,'unqualified');}
});
test('report preserves bounded scenarios, attribution and limits without policy prose',()=>{const c=loadCase('AT-14');policy(c).payload.decision_rule='CANARY DO NOT EXECUTE';const r=evaluateCase(c),text=renderReport(JSON.parse(renderReport(r,'json')),'text');assert.match(text,/hypothetical review/i);assert.match(text,/convergence/i);assert.ok(!text.includes('CANARY DO NOT EXECUTE'));assert.equal(finding(r).scenarios.length,9);});
test('saved response evidence and trace associations cannot point elsewhere',()=>{
 for(const mutate of [r=>finding(r).evidence[0].reference.sha256='0'.repeat(64),r=>finding(r).trace.observation=finding(r).evidence[0].reference,r=>finding(r).urgent.execution_authorized=true]){const r=JSON.parse(renderReport(evaluateCase(loadCase('AT-14')),'json'));mutate(r);assert.throws(()=>validateReport(r));}
});
test('saved hypothetical success cannot discard applicability, reconciliation or stop consistency',()=>{
 for(const mutate of [s=>s.applicable=false,s=>s.attempts[0].effect='unknown',s=>{s.declared_stop='no-progress';s.stop='no-progress';},s=>s.resource_unit='wrong']){const r=JSON.parse(renderReport(evaluateCase(loadCase('AT-14')),'json'));mutate(finding(r).scenarios[0]);assert.throws(()=>validateReport(r));}
});
test('every referenced observation needs usable evidence, including additional slots',()=>{
 for(const location of ['authority_refs','prerequisite_evidence','recovery_authority']){const c=loadCase('AT-14'),p=policy(c),extra=structuredClone(c.records.find(x=>x.key.id==='bounded-response-capacity'));extra.key.id='extra-evidence';extra.payload.subject.id='extra-slot';extra.payload.sequence=99;extra.payload.observed_at='2026-11-16T11:58:00.000Z';c.records.push(extra);c.deliveries.push({observation:recordRef(extra),receiver:'fictional-reviewer',received_at:'2026-11-16T12:00:21.000Z',reason:null});(location==='authority_refs'?p.payload:p.payload.correction)[location].push(recordRef(extra));const r=evaluateCase(c);validateReport(r);assert.equal(finding(r).qualification,'unqualified');assert.ok(finding(r).defects.includes('stale'));}
});
test('saved positive review needs current receipts and exact trace artifact association',()=>{
 for(const mutate of [r=>r.observation_context.find(x=>x.subject.id==='capacity').receipts=[],r=>r.observation_context.find(x=>x.subject.id==='capacity').observed_at='2026-11-16T11:58:00.000Z',r=>finding(r).trace.artifact.sha256='0'.repeat(64)]){const r=JSON.parse(renderReport(evaluateCase(loadCase('AT-14')),'json'));mutate(r);assert.throws(()=>validateReport(r));}
});
