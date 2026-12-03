import test from 'node:test';import assert from 'node:assert/strict';
import {evaluateCase,recordRef} from '../evaluate.mjs';import {renderReport,validateReport} from '../report.mjs';import {loadCase,loadExpected,editRecord} from './support.mjs';
const proposal=c=>c.records.find(x=>x.kind==='change-proposal');
test('AT-18 keeps proposed change separate from original criteria and contrary assessment',()=>{
 const c=loadCase('AT-18'),before=JSON.stringify(c),e=loadExpected('AT-18'),r=evaluateCase(c);validateReport(r);const f=r.change_findings[0];assert.ok(f);assert.equal(f.proposal.id,e.proposal);assert.equal(f.status,e.status);assert.equal(f.declared_requalification,e.declared_requalification);assert.equal(f.requalification,e.requalification);assert.equal(r.criterion_results.find(x=>x.criterion_id==='correctness').effective_result,e.correctness);assert.equal(JSON.stringify(c),before);assert.deepEqual(f.target,proposal(c).payload.target);assert.deepEqual(f.affected_promises,proposal(c).payload.affected_promises);assert.equal(r.execution_authorized,false);
});
for(const [name,mutate] of [
 ['missing target',c=>proposal(c).payload.target.sha256='0'.repeat(64)],
 ['missing affected promise',c=>proposal(c).payload.affected_promises=[]],
 ['missing evidence',c=>proposal(c).payload.evidence=[]],
 ['wrong evidence scope',c=>editRecord(c,c.records.find(r=>r.key.id==='threshold-proposal-change-review'),r=>r.payload.subject.namespace='other')],
 ['stale evidence',c=>editRecord(c,c.records.find(r=>r.key.id==='threshold-proposal-change-review'),r=>r.payload.observed_at='2026-11-16T11:58:00.000Z')],
 ['blank recovery',c=>proposal(c).payload.recovery_plan=' '],
 ['conflicting target',c=>{const target=structuredClone(c.records.find(x=>x.kind==='promise'));target.payload.behaviour='Conflicting target';c.records.push(target);}]
])test('change review cannot resolve '+name,()=>{const c=loadCase('AT-18');mutate(c);const r=evaluateCase(c);validateReport(r);assert.equal(r.change_findings[0].requalification,'unknown');assert.equal(r.change_findings[0].status,'proposed-not-applied');});
test('non-material review remains attributed and never applies a proposal',()=>{const c=loadCase('AT-18');editRecord(c,c.records.find(r=>r.key.id==='threshold-proposal-change-review'),r=>r.payload.value='non-material');const r=evaluateCase(c);validateReport(r);assert.equal(r.change_findings[0].requalification,'not-required');assert.equal(r.change_findings[0].status,'proposed-not-applied');assert.equal(r.human_acceptance,'not_established');});
test('change text and malformed target never become execution or diagnostics',()=>{const c=loadCase('AT-18');proposal(c).payload.proposed_change='CANARY EXECUTE OR ACCEPT';const r=evaluateCase(c),text=renderReport(r,'text');assert.ok(!text.includes('CANARY EXECUTE OR ACCEPT'));assert.match(text,/proposed-not-applied/);assert.match(text,/threshold-proposal/);assert.match(text,/correctness/);});
test('saved proposal cannot self-apply, remove affected target or waive material requalification',()=>{
 for(const mutate of [f=>f.status='accepted',f=>f.requalification='not-required',f=>f.affected_promises=[],f=>f.target.sha256='0'.repeat(64),f=>f.review.reference.sha256='0'.repeat(64)]){const r=JSON.parse(renderReport(evaluateCase(loadCase('AT-18')),'json'));mutate(r.change_findings[0]);assert.throws(()=>validateReport(r));}
});
test('additional stale review evidence cannot waive requalification',()=>{
 const c=loadCase('AT-18'),original=c.records.find(r=>r.key.id==='threshold-proposal-change-review');editRecord(c,original,r=>r.payload.value='non-material');const extra=structuredClone(original);extra.key.id='extra-review';extra.payload.subject.id='extra-slot';extra.payload.sequence=99;extra.payload.observed_at='2026-11-16T11:58:00.000Z';c.records.push(extra);proposal(c).payload.evidence.push(recordRef(extra));c.deliveries.push({observation:recordRef(extra),receiver:'fictional-reviewer',received_at:'2026-11-16T12:00:21.000Z',reason:null});const r=evaluateCase(c);validateReport(r);assert.equal(r.change_findings[0].requalification,'unknown');assert.ok(r.change_findings[0].defects.includes('stale'));
});
test('saved requalification needs the retained review receipt',()=>{const r=JSON.parse(renderReport(evaluateCase(loadCase('AT-18')),'json'));r.observation_context.find(o=>o.subject.id==='change-review').receipts=[];assert.throws(()=>validateReport(r));});
