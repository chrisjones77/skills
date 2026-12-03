import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCase,recordRef} from '../evaluate.mjs';
import {validateReport} from '../report.mjs';
import {hashRaw} from '../encoding.mjs';
import {loadCase,loadExpected,assertEvidenceExpected,editRecord} from './support.mjs';
const row=(r,id='correctness')=>r.criterion_results.find(x=>x.criterion_id===id);
const observation=(c,id)=>c.records.find(x=>x.kind==='observation'&&x.key.id===id);
const assessment=(c,id)=>c.records.find(x=>x.kind==='assessment'&&x.payload.criterion_id===id);
function fulfilmentClaim(c){
 const promise=c.records.find(r=>r.kind==='promise');
 return {schema:'uwh.assurance.record.v1',kind:'claim',key:{namespace:'fiction',id:'fulfilment'},revision:1,payload:{promise:recordRef(promise),claimant:'fictional-recipient',made_at:c.evaluation_at,criterion_ids:['mission'],claimed_result:'supported',evidence:[],limitations:['synthetic-only']},unknowns:[]};
}
for(const reverse of [false,true])test('conflicting claim identities retain both references without changing unrelated assessments: '+reverse,()=>{
 const c=loadCase('AT-10'),baseline=evaluateCase(c),first=fulfilmentClaim(c),other=structuredClone(first);other.payload.claimed_result='contradicted';
 c.records.push(...(reverse?[other,first]:[first,other]));const before=JSON.stringify(c),r=evaluateCase(c);validateReport(r);
 assert.deepEqual(r.record_findings.filter(f=>f.record?.kind==='claim'),(reverse?[other,first]:[first,other]).map(x=>({record:recordRef(x),code:'content-conflict'})));
 assert.deepEqual(r.criterion_results,baseline.criterion_results);assert.equal(JSON.stringify(c),before);
});
for(const duplicate of [true,false])test('claim duplicate or distinct identity is not a content conflict: '+duplicate,()=>{
 const c=loadCase('AT-10'),first=fulfilmentClaim(c),other=structuredClone(first);
 if(!duplicate){other.key.id='different-claim';other.payload.claimed_result='contradicted';}
 c.records.push(first,other);const r=evaluateCase(c);validateReport(r);
 assert.deepEqual(r.record_findings.filter(f=>f.record?.kind==='claim'),duplicate?[{record:recordRef(first),code:'duplicate'}]:[]);
});
function comparisonCase(left,right,claim){
 const c=loadCase('AT-10');
 for(const [name,value] of Object.entries({left,right,claim})){
  const artifact=c.artifacts.find(x=>x.label===name),oldHash=artifact.sha256;
  artifact.content_utf8=typeof value==='string'?value:JSON.stringify(value);artifact.sha256=hashRaw(artifact.content_utf8);
  function replace(x){if(!x||typeof x!=='object')return;if(x.label===name&&x.sha256===oldHash&&x.digest_scope==='raw-utf8')x.sha256=artifact.sha256;else for(const v of Object.values(x))replace(v);}
  for(const record of c.records)editRecord(c,record,replace);replace(c.comparison);
 }
 return c;
}
test('comparison distinguishes types and absent keys and treats differences as an unordered set',()=>{
 const c=comparisonCase({facts:{count:1,left:true}},{facts:{count:'1',right:true}},{differences:['right','count','left']});const r=evaluateCase(c);validateReport(r);assert.equal(row(r).effective_result,'supported');
 const wrong=comparisonCase({facts:{count:1}},{facts:{count:'1'}},{differences:[]});assert.equal(row(evaluateCase(wrong)).effective_result,'contradicted');
});
test('comparison permits the 64-key union of two bounded 32-key inputs',()=>{
 const left=Object.fromEntries(Array.from({length:32},(_,i)=>['left'+i,i])),right=Object.fromEntries(Array.from({length:32},(_,i)=>['right'+i,i]));
 const r=evaluateCase(comparisonCase({facts:left},{facts:right},{differences:[...Object.keys(right),...Object.keys(left)]}));validateReport(r);assert.equal(row(r).effective_result,'supported');
});
test('malformed or oversized comparison content remains indeterminate despite correct byte hashes',()=>{
 for(const [left,right,claim] of [
  [{facts:{a:1}},{facts:{a:2}},{differences:['a','a']}],
  [{facts:Object.fromEntries(Array.from({length:33},(_,i)=>['k'+i,i]))},{facts:{}},{differences:[]}],
  ['{"facts":{"a":1,"a":2}}',{facts:{}},{differences:['a']}],
  [{facts:{a:null}},{facts:{}},{differences:['a']}]
 ]){const r=evaluateCase(comparisonCase(left,right,claim));validateReport(r);assert.equal(row(r).effective_result,'indeterminate');assert.deepEqual(row(r).defects,['invalid-evidence']);}
});
for(const id of ['AT-05','AT-06','AT-07','AT-08','AT-09','AT-10'])test(id+' matches independent semantic oracle',()=>{const c=loadCase(id),before=JSON.stringify(c),r=evaluateCase(c);validateReport(r);assertEvidenceExpected(r,loadExpected(id));assert.equal(JSON.stringify(c),before);});
test('comparison computes substance rather than echoing supported claim or matching hashes',()=>{const r=evaluateCase(loadCase('AT-05'));assert.equal(row(r).recorded_result,'supported');assert.equal(row(r).effective_result,'contradicted');assert.equal(row(r,'correctness-control').effective_result,'supported');assert.equal(row(r,'obligations').effective_result,'indeterminate');});
for(const [name,mutate,code] of [
 ['missing observation',c=>c.records=c.records.filter(x=>!(x.kind==='observation'&&x.key.id==='left')),'missing'],
 ['missing receipt',c=>c.deliveries=c.deliveries.filter(x=>x.observation.id!=='left'),'missing-receipt'],
 ['stale observed time',c=>editRecord(c,observation(c,'left'),r=>r.payload.observed_at='2026-11-16T11:59:00.000Z'),'stale'],
 ['future observation',c=>editRecord(c,observation(c,'left'),r=>r.payload.observed_at='2026-11-16T12:01:00.000Z'),'clock-uncertain'],
 ['unknown receipt',c=>{c.deliveries[0].received_at=null;c.deliveries[0].reason='unknown';},'clock-uncertain'],
 ['reversed receipt',c=>c.deliveries[0].received_at='2026-11-16T11:59:59.000Z','clock-uncertain'],
 ['wrong selector subject',c=>editRecord(c,observation(c,'left'),r=>r.payload.subject.id='different'),'selector-mismatch'],
 ['missing artifact',c=>c.artifacts=c.artifacts.filter(a=>a.label!=='left'),'inaccessible'],
 ['artifact digest mismatch',c=>c.artifacts[0].content_utf8='{}','digest-mismatch'],
 ['epoch reused after source change',c=>editRecord(c,observation(c,'left'),r=>r.payload.producer.source_revision='new-source'),'epoch-conflict'],
 ['missing assessor',c=>{const a=assessment(c,'correctness');a.payload.assessor=null;a.unknowns.push({field:'assessor',reason:'unknown'});},'missing-assessment'],
 ['future assessment',c=>assessment(c,'correctness').payload.assessed_at='2026-11-16T12:01:00.000Z','clock-uncertain']
])test('dependent comparison remains indeterminate: '+name,()=>{const c=loadCase('AT-10');mutate(c);const r=evaluateCase(c);validateReport(r);assert.equal(row(r).effective_result,'indeterminate');assert.ok(row(r).defects.includes(code),row(r).defects.join(','));});
test('equal age passes; stricter observation or criterion age dominates and duplicate receipt cannot renew it',()=>{
 const c=loadCase('AT-10');c.evaluation_at='2026-11-16T12:00:45.000Z';assert.equal(row(evaluateCase(c)).effective_result,'supported');c.evaluation_at='2026-11-16T12:00:45.001Z';assert.equal(row(evaluateCase(c)).effective_result,'indeterminate');
 c.deliveries.push({...c.deliveries[0],received_at:c.evaluation_at});assert.equal(row(evaluateCase(c)).freshness_checks[0].status,'stale');
 c.evaluation_at='2026-11-16T12:00:30.000Z';editRecord(c,observation(c,'left'),r=>r.payload.freshness_seconds=20);assert.equal(row(evaluateCase(c)).freshness_checks[0].effective_seconds,20);assert.equal(row(evaluateCase(c)).effective_result,'indeterminate');
});
test('namespace and epoch distinguish identities; content and sequence conflicts cannot be selected away',()=>{
 const c=loadCase('AT-09'),r=evaluateCase(c);assert.ok(r.record_findings.some(x=>x.code==='duplicate'));assert.ok(r.record_findings.some(x=>x.code==='content-conflict'));assert.ok(r.observation_context.some(x=>x.observation.producer_epoch==='epoch-2'));assert.equal(r.coverage.terminal_complete,'incomplete');
 const s=loadCase('AT-10');editRecord(s,observation(s,'right'),x=>x.payload.sequence=1);const result=evaluateCase(s);assert.ok(row(result).defects.includes('sequence-conflict'));
});
test('independence stays attributed; a second agent sharing source/oracle/tools does not qualify',()=>{
 const c=loadCase('AT-10'),a=assessment(c,'mission');const r=evaluateCase(c);assert.equal(row(r,'mission').effective_result,'indeterminate');assert.equal(row(r,'mission').independence.oracle_shared,true);
 for(const k of ['assessor_shared','source_shared','oracle_shared','tools_shared'])a.payload.independence[k]=false;
 const qualified=row(evaluateCase(c),'mission');assert.equal(qualified.effective_result,'supported');assert.equal(qualified.basis,'assessor-declaration');assert.ok(qualified.limitations.includes('producer-declared'));
 a.payload.independence.basis=' ';assert.equal(row(evaluateCase(c),'mission').effective_result,'indeterminate');
});
test('corrections retain both originals and relations; missing derivation inputs stay unresolved',()=>{
 const c=loadCase('AT-08'),r=evaluateCase(c);assert.ok(r.observation_context.some(x=>x.corrects!==null));assert.equal(row(r,'risk').effective_result,'indeterminate');
 const d=loadCase('AT-10');d.records=d.records.filter(x=>!(x.kind==='observation'&&x.key.namespace==='facts'&&x.key.id==='mission'));assert.equal(row(evaluateCase(d),'mission').effective_result,'indeterminate');
});
test('not-applicable needs attributed rationale and evidence; missing evidence is not inapplicability',()=>{
 const c=loadCase('AT-10'),a=assessment(c,'correctness-control');a.payload.recorded_result='not-applicable';assert.equal(row(evaluateCase(c),'correctness-control').effective_result,'not-applicable');a.payload.rationale=' ';assert.equal(row(evaluateCase(c),'correctness-control').effective_result,'indeterminate');a.payload.rationale='Fictional exclusion';a.payload.evidence=[];assert.equal(row(evaluateCase(c),'correctness-control').effective_result,'indeterminate');
});
test('explicit assessment supersession selects a complete chain, not latest timestamp',()=>{
 const c=loadCase('AT-10'),old=assessment(c,'correctness-control'),newer=structuredClone(old);newer.key.id='replacement';newer.payload.supersedes=recordRef(old);newer.payload.recorded_result='contradicted';c.records.push(newer);
 let r=row(evaluateCase(c),'correctness-control');assert.equal(r.effective_result,'contradicted');assert.equal(r.assessment_history.length,2);assert.equal(r.assessment.id,'replacement');
 newer.payload.supersedes=null;r=row(evaluateCase(c),'correctness-control');assert.equal(r.effective_result,'indeterminate');assert.ok(r.defects.includes('assessment-conflict'));assert.equal(r.assessment,null);
});

test('coverage distinguishes present bytes from usable evidence and never invents an expected terminal',()=>{
 const c=loadCase('AT-06'),r=evaluateCase(c);assert.equal(r.coverage.missing.length,0);assert.equal(r.coverage.present.length,6);assert.equal(r.coverage.terminal_complete,'incomplete');
 const empty=loadCase('AT-10');empty.required_observations=[];assert.equal(evaluateCase(empty).coverage.terminal_complete,'unknown');
 const complete=evaluateCase(loadCase('AT-10'));assert.equal(complete.coverage.terminal_complete,'claimed-complete');assert.ok(!complete.coverage.required.some(x=>x.id==='terminal'));
});
test('AT-09 retains all receipts and conflicting candidates without multiplying identical observations',()=>{
 const r=evaluateCase(loadCase('AT-09')),left=r.observation_context.filter(x=>x.observation.id==='left');assert.equal(left.length,3);
 const original=left.find(x=>x.observation.producer_epoch==='epoch-1'&&x.receipts.length===3);assert.ok(original);assert.deepEqual(original.receipts.map(x=>x.delivery_index),[0,6,9]);
 const f=row(r).freshness_checks[0];assert.equal(f.selected_delivery_index,0);assert.equal(f.status,'fresh');assert.ok(row(r).defects.includes('content-conflict'));
});
test('assessment fork, missing predecessor and absent reviewer are separate unresolved gates',()=>{
 for(const scenario of ['fork','missing','reviewer']){
  const c=loadCase('AT-10'),old=assessment(c,'correctness-control');
  if(scenario==='reviewer'){old.payload.adequacy.reviewer=null;old.unknowns.push({field:'adequacy.reviewer',reason:'unknown'});}
  else {const a=structuredClone(old);a.key.id='successor';a.payload.supersedes=scenario==='missing'?{...recordRef(old),sha256:'b'.repeat(64)}:recordRef(old);c.records.push(a);if(scenario==='fork'){const b=structuredClone(a);b.key.id='other-successor';c.records.push(b);}}
  const result=row(evaluateCase(c),'correctness-control');assert.equal(result.effective_result,'indeterminate');assert.ok(result.defects.includes(scenario==='reviewer'?'missing-assessment':'assessment-conflict'));
 }
});
test('a correction cannot launder conflicting predecessor bytes into support',()=>{
 const c=loadCase('AT-08');editRecord(c,observation(c,'risk-correction'),r=>r.payload.value=true);const original=observation(c,'risk'),conflicting=structuredClone(original);conflicting.payload.coverage=['different'];c.records.push(conflicting);c.deliveries.push({observation:recordRef(conflicting),receiver:'fictional-reviewer',received_at:'2026-11-16T12:00:01.000Z',reason:null});
 const result=row(evaluateCase(c),'risk');assert.equal(result.effective_result,'indeterminate');assert.ok(result.defects.includes('content-conflict'));
});
test('repeated derivation references share bounded dependency evaluation',()=>{
 const c=loadCase('AT-10');let prior=observation(c,'control');
 for(let i=0;i<8;i++){
  const next=structuredClone(prior);next.key.id='derived-'+i;next.payload.subject.id='derived-'+i;next.payload.sequence=100+i;next.payload.provenance='derived';next.payload.derivation={inputs:Array(16).fill(recordRef(prior)),method:'Fictional repeated dependency',limitations:['shared-assumptions']};c.records.push(next);c.deliveries.push({observation:recordRef(next),receiver:'fictional-reviewer',received_at:'2026-11-16T12:00:01.000Z',reason:null});prior=next;
 }
 const r=evaluateCase(c);validateReport(r);assert.equal(r.observation_context.length,15);assert.equal(row(r).effective_result,'supported');
});
test('promise dependencies require current declared true observations, not mere record presence',()=>{
 for(const mode of ['true','false','promise']){const c=loadCase('AT-10'),p=c.records.find(x=>x.kind==='promise'),o=observation(c,'control');if(mode==='false')editRecord(c,o,r=>r.payload.value=false);let dependency=recordRef(o);if(mode==='promise'){const other=structuredClone(p);other.key.id='unassessed-dependency';c.records.push(other);dependency=recordRef(other);}editRecord(c,p,r=>r.payload.dependencies=[dependency]);const r=evaluateCase(c);validateReport(r);assert.equal(row(r).effective_result,mode==='true'?'supported':'indeterminate');assert.equal(row(r).dependency_checks[0].effective,mode==='true'?'usable':'unresolved');}
});

function correctionWithDerivedPredecessor(c){
 const control=observation(c,'control'),predecessor=structuredClone(control);predecessor.key.id='control-original';predecessor.payload.sequence=20;
 predecessor.payload.provenance='derived';predecessor.payload.derivation={inputs:[recordRef(observation(c,'left'))],method:'Fictional derivation',limitations:[]};
 c.records.push(predecessor);c.deliveries.push({observation:recordRef(predecessor),receiver:'fictional-reviewer',received_at:'2026-11-16T12:00:01.000Z',reason:null});
 editRecord(c,control,r=>r.payload.corrects=recordRef(predecessor));return predecessor;
}
for(const [scenario,expected] of [['conflict','content-conflict'],['missing-input','missing'],['invalid-derivation','invalid-evidence'],['invalid-ancestor-correction','invalid-evidence']])test('correction retains transitive predecessor uncertainty: '+scenario,()=>{
 const c=loadCase('AT-10'),predecessor=correctionWithDerivedPredecessor(c),left=observation(c,'left');
 if(scenario==='conflict'){const conflict=structuredClone(left);conflict.payload.coverage=['conflicting-content'];c.records.push(conflict);}
 if(scenario==='missing-input')c.records=c.records.filter(r=>r!==left);
 if(scenario==='invalid-derivation')editRecord(c,predecessor,r=>r.payload.derivation.inputs=[]);
 if(scenario==='invalid-ancestor-correction'){
  const ancestor=structuredClone(predecessor);ancestor.key.id='ancestor';ancestor.payload.sequence=21;ancestor.payload.subject.id='different-subject';ancestor.payload.derivation=null;ancestor.payload.provenance='synthetic';c.records.push(ancestor);
  editRecord(c,predecessor,r=>r.payload.corrects=recordRef(ancestor));
 }
 const before=JSON.stringify(c),report=evaluateCase(c);validateReport(report);const result=row(report,'correctness-control');
 assert.equal(result.effective_result,'indeterminate');assert.ok(result.defects.includes(expected),result.defects.join(','));
 assert.ok(report.record_findings.some(f=>f.record?.id==='control'&&f.code===expected));
 assert.ok(report.observation_context.some(o=>o.observation.id==='control-original'));assert.equal(JSON.stringify(c),before);
});
test('fresh correction can supply new evidence without refreshing historical predecessor evidence',()=>{
 const c=loadCase('AT-10'),predecessor=correctionWithDerivedPredecessor(c);
 editRecord(c,predecessor,r=>r.payload.observed_at='2026-11-16T11:00:00.000Z');
 c.deliveries=c.deliveries.filter(d=>d.observation.id!=='control-original');
 editRecord(c,observation(c,'left'),r=>r.payload.observed_at='2026-11-16T11:00:00.000Z');
 const report=evaluateCase(c);validateReport(report);assert.equal(row(report,'correctness-control').effective_result,'supported');
 assert.ok(report.record_findings.some(f=>f.record?.id==='control-original'&&f.code==='missing-receipt'));
 assert.ok(report.record_findings.some(f=>f.record?.id==='control-original'&&f.code==='stale'));
});
