import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCase,recordRef} from '../evaluate.mjs';
import {renderReport,validateReport} from '../report.mjs';
import {executeRequest} from '../cli.mjs';
import {loadCase,editRecord} from './support.mjs';
test('four dimensions retain recorded versus effective judgments, history and separate human disposition',()=>{
 const r=evaluateCase(loadCase('AT-05'));validateReport(r);assert.deepEqual(Object.keys(r.dimensions),['mission','obligations','risk','correctness']);assert.equal(r.dimensions.correctness.length,2);assert.equal(r.human_acceptance,'not_established');assert.equal(r.execution_authorized,false);assert.ok(r.criterion_results.every(x=>x.assessment_history.length===1));assert.ok(!Object.hasOwn(r,'pass'));
 const text=renderReport(r,'text');assert.match(text,/mechanical comparison/i);assert.match(text,/attributed assessor/i);assert.ok(!text.includes('Fictional attributed judgment; no institutional certification'));
});
test('JSON and text preserve receipt selection, thresholds, provenance and unknowns without fetching source',()=>{
 const c=loadCase('AT-06'),r=evaluateCase(c);validateReport(r);const saved=JSON.parse(renderReport(r,'json'));const text=renderReport(saved,'text');assert.match(text,/freshness_checks/);assert.match(text,/producer_epoch/);assert.equal(saved.observation_context.length,6);assert.ok(saved.criterion_results.find(x=>x.criterion_id==='correctness').freshness_checks.some(x=>x.selected_delivery_index===null));assert.equal(saved.input_sha256,r.input_sha256);
 const fields=JSON.parse(renderReport(saved,'json'));assert.deepEqual(fields,saved);
});
test('reordered delivery retains original indices and does not invent causality',()=>{
 const c=loadCase('AT-10');c.deliveries.push({...c.deliveries[0],received_at:'2026-11-16T12:00:29.000Z'});c.deliveries.reverse();const r=evaluateCase(c);validateReport(r);const check=r.criterion_results.find(x=>x.criterion_id==='correctness').freshness_checks[0];assert.equal(check.selected_delivery_index,c.deliveries.length-1);assert.equal(r.observation_context.find(x=>x.observation.id==='left').receipts.length,2);
});
test('report metadata cannot silently upgrade a missing assessment or omit a dimension',()=>{
 const r=evaluateCase(loadCase('AT-05'));r.criterion_results[0].assessment_history=[];assert.throws(()=>validateReport(r));
 const d=evaluateCase(loadCase('AT-05'));delete d.dimensions.risk;assert.throws(()=>validateReport(d));
});
test('history retains assessment time and explicitly disclosed shared assumptions',()=>{
 const r=evaluateCase(loadCase('AT-10')),m=r.criterion_results.find(x=>x.criterion_id==='mission');assert.equal(m.assessment_history[0].assessed_at,'2026-11-16T12:00:20.000Z');assert.equal(m.independence.tools_shared,true);assert.equal(m.independence.basis_present,true);assert.equal(m.adequacy.reviewer,'fictional-reviewer');assert.ok(renderReport(r,'text').includes('Required independence has not been established'));
});
test('report refuses selecting a superseded assessment despite matching copied fields',()=>{
 const c=loadCase('AT-10'),old=c.records.find(x=>x.kind==='assessment'&&x.payload.criterion_id==='correctness-control'),replacement=structuredClone(old);replacement.key.id='replacement';replacement.payload.supersedes=recordRef(old);replacement.payload.recorded_result='contradicted';c.records.push(replacement);
 const r=evaluateCase(c);validateReport(r);const selected=r.criterion_results.find(x=>x.criterion_id==='correctness-control');selected.assessment=recordRef(old);selected.recorded_result='supported';selected.effective_result='supported';assert.throws(()=>validateReport(r));
});
test('freshness check must explain the exact need binding, not another valid context',()=>{
 const r=evaluateCase(loadCase('AT-10')),checks=r.criterion_results.find(x=>x.criterion_id==='correctness').freshness_checks;checks[0].observation=checks[1].observation;checks[0].selected_delivery_index=checks[1].selected_delivery_index;assert.throws(()=>validateReport(r));
});
test('saved criterion cannot invent a fulfilled promise dependency',()=>{
 const r=evaluateCase(loadCase('AT-10')),c=r.criterion_results.find(x=>x.criterion_id==='correctness');c.dependencies=[{kind:'observation',namespace:'facts',id:'nonexistent',revision:1,sha256:'0'.repeat(64),producer_id:'producer',producer_epoch:'epoch-1'}];assert.throws(()=>validateReport(r));c.dependency_checks=[{dependency:c.dependencies[0],declared_value:true,freshness_seconds:45,effective:'usable',defects:[]}];assert.throws(()=>validateReport(r));
});
function replay(report,format){
 return executeRequest({command:'replay',filename:'/synthetic/saved-report.json',format},{read:()=>Buffer.from(JSON.stringify(report))});
}
test('JSON and text replay preserve both conflicting claim references without claim payloads',()=>{
 const source=loadCase('AT-10'),promise=source.records.find(r=>r.kind==='promise');
 const first={schema:'uwh.assurance.record.v1',kind:'claim',key:{namespace:'fiction',id:'fulfilment'},revision:1,payload:{promise:recordRef(promise),claimant:'claimant-payload-canary',made_at:source.evaluation_at,criterion_ids:['mission'],claimed_result:'supported',evidence:[],limitations:['synthetic-only']},unknowns:[]};
 const other=structuredClone(first);other.payload.claimed_result='contradicted';source.records.push(first,other);
 const report=evaluateCase(source),wanted=[first,other].map(r=>({record:recordRef(r),code:'content-conflict'}));
 assert.deepEqual(report.record_findings.filter(f=>f.record?.kind==='claim'),wanted);
 for(const format of ['json','text']){
  const result=replay(report,format);assert.equal(result.status,0);
  for(const finding of wanted)assert.ok(result.output.includes(finding.record.sha256));
  assert.ok(result.output.includes('content-conflict'));assert.ok(!result.output.includes('claimant-payload-canary'));
 }
 assert.deepEqual(JSON.parse(replay(report,'json').output).record_findings.filter(f=>f.record?.kind==='claim'),wanted);
});
function refusesConclusion(report){
 assert.throws(()=>validateReport(report));
 for(const format of ['json','text']){
  assert.throws(()=>renderReport(report,format));
  const result=replay(report,format);assert.equal(result.status,2);assert.equal(result.output,undefined);
 }
}
test('saved binding cannot invent historical adoption from the unsupported AT-17 projection',()=>{
 const report=evaluateCase(loadCase('AT-17')),binding=report.binding_findings[0];
 assert.equal(binding.content_binding,'unsupported');assert.equal(binding.historical_adoption,'unknown');
 binding.historical_adoption='synthetic-recorded';binding.window_at_acceptance='outside';
 refusesConclusion(report);
});
for(const content of ['mismatch','unbound','unsupported'])for(const adoption of ['synthetic-recorded','not-recorded'])test(`saved binding rejects ${adoption} with ${content} content`,()=>{
 const report=evaluateCase(loadCase('AT-01')),binding=report.binding_findings.find(b=>b.historical_adoption==='synthetic-recorded');
 assert.ok(binding);binding.content_binding=content;binding.historical_adoption=adoption;
 refusesConclusion(report);
});
for(const window of ['outside','unknown'])test(`saved binding rejects recorded historical adoption with ${window} acceptance window`,()=>{
 const report=evaluateCase(loadCase('AT-01')),binding=report.binding_findings.find(b=>b.historical_adoption==='synthetic-recorded');
 assert.equal(binding.content_binding,'matched');binding.window_at_acceptance=window;refusesConclusion(report);
});
test('saved binding preserves historical adoption after expiry withdrawal and supersession without current acceptance',()=>{
 const current=evaluateCase(loadCase('AT-01')),revised=evaluateCase(loadCase('AT-02')),withdrawn=evaluateCase(loadCase('AT-03'));
 assert.ok(revised.binding_findings.some(b=>b.historical_adoption==='synthetic-recorded'&&b.validity==='superseded'&&!b.is_current_assignment));
 assert.ok(withdrawn.binding_findings.some(b=>b.historical_adoption==='synthetic-recorded'&&b.validity==='withdrawn'&&b.window_at_evaluation==='outside'&&b.current_acceptance===null));
 for(const report of [current,revised,withdrawn,evaluateCase(loadCase('AT-04')),evaluateCase(loadCase('AT-17'))]){
  validateReport(report);
  for(const format of ['json','text']){const result=replay(report,format);assert.equal(result.status,0);assert.ok(result.output);}
  assert.deepEqual(JSON.parse(replay(report,'json').output).binding_findings,report.binding_findings);
 }
});
for(const result of ['supported','contradicted','not-applicable']){
 for(const flag of ['assessor_shared','source_shared','oracle_shared','tools_shared'])for(const shared of [true,null])test(`required independence rejects ${result} with ${flag}=${shared}`,()=>{
  const report=evaluateCase(loadCase('AT-10')),c=report.criterion_results.find(x=>x.criterion_id==='mission');
  c.recorded_result=result;c.assessment_history[0].recorded_result=result;c.effective_result=result;c.defects=[];
  for(const key of ['assessor_shared','source_shared','oracle_shared','tools_shared'])c.independence[key]=false;
  c.independence[flag]=shared;refusesConclusion(report);
 });
 test('required independence rejects absent basis for '+result,()=>{
  const report=evaluateCase(loadCase('AT-10')),c=report.criterion_results.find(x=>x.criterion_id==='mission');
  c.recorded_result=result;c.assessment_history[0].recorded_result=result;c.effective_result=result;c.defects=[];
  for(const key of ['assessor_shared','source_shared','oracle_shared','tools_shared'])c.independence[key]=false;
  c.independence.basis_present=false;refusesConclusion(report);
 });
}
test('required independence survives projection and successful locally supported replay',()=>{
 const source=loadCase('AT-10'),assessment=source.records.find(x=>x.kind==='assessment'&&x.payload.criterion_id==='mission');
 editRecord(source,assessment,a=>{for(const key of ['assessor_shared','source_shared','oracle_shared','tools_shared'])a.payload.independence[key]=false;});
 const report=evaluateCase(source),c=report.criterion_results.find(x=>x.criterion_id==='mission');
 assert.equal(c.independence_required,true);assert.equal(c.effective_result,'supported');validateReport(report);
 for(const format of ['json','text'])assert.equal(replay(report,format).status,0);
});
test('non-required independence permits disclosed sharing and absent basis',()=>{
 const source=loadCase('AT-10'),promise=source.records.find(x=>x.kind==='promise');
 editRecord(source,promise,p=>{p.payload.criteria.find(x=>x.id==='mission').independence_required=false;});
 const assessment=source.records.find(x=>x.kind==='assessment'&&x.payload.criterion_id==='mission');
 editRecord(source,assessment,a=>{a.payload.independence.basis=' ';});
 const report=evaluateCase(source),c=report.criterion_results.find(x=>x.criterion_id==='mission');
 assert.equal(c.independence_required,false);assert.equal(c.effective_result,'supported');assert.equal(c.independence.tools_shared,true);assert.equal(c.independence.basis_present,false);
 for(const format of ['json','text'])assert.equal(replay(report,format).status,0);
});
for(const value of [undefined,null,'false'])test('replay refuses missing or nonboolean independence requirement: '+String(value),()=>{
 const report=evaluateCase(loadCase('AT-10')),c=report.criterion_results.find(x=>x.criterion_id==='mission');
 if(value===undefined)delete c.independence_required;else c.independence_required=value;
 refusesConclusion(report);
});
test('saved AT-10 risk cannot upgrade a retained missing derivation observation',()=>{
 const source=loadCase('AT-10'),risk=source.records.find(r=>r.kind==='observation'&&r.key.id==='risk');
 editRecord(source,risk,r=>{r.payload.provenance='derived';r.payload.derivation={inputs:[{...recordRef(r),id:'not-supplied',sha256:'0'.repeat(64)}],method:'Fictional derivation',limitations:[]};});
 const report=evaluateCase(source),criterion=report.criterion_results.find(c=>c.criterion_id==='risk');
 assert.equal(criterion.effective_result,'indeterminate');assert.ok(criterion.defects.includes('missing'));validateReport(report);
 criterion.effective_result='supported';criterion.defects=[];refusesConclusion(report);
});
test('AT-10 obligations cannot upgrade missing evidence in validation rendering or replay',()=>{
 const saved=JSON.parse(renderReport(evaluateCase(loadCase('AT-10')),'json'));
 const obligations=saved.criterion_results.find(c=>c.criterion_id==='obligations');
 assert.equal(obligations.effective_result,'indeterminate');assert.deepEqual(obligations.defects,['missing-evidence','missing']);
 for(const result of ['supported','contradicted','not-applicable']){const altered=structuredClone(saved);altered.criterion_results.find(c=>c.criterion_id==='obligations').effective_result=result;refusesConclusion(altered);}
});
const retainedGateMutations=[
 ['retained defect',c=>c.defects.push('missing-evidence')],
 ['missing adequacy',c=>c.adequacy=null],
 ['inadequate review',c=>c.adequacy.result='inadequate'],
 ['unknown adequacy',c=>c.adequacy.result='unknown'],
 ['missing reviewer',c=>c.adequacy.reviewer=null],
 ['missing adequacy evidence',c=>c.adequacy.evidence=[]],
 ['unresolved adequacy observation',c=>c.adequacy.evidence[0].sha256='0'.repeat(64)],
 ['missing assessor',c=>{c.assessor=null;c.assessment_history[0].assessor=null;}],
 ['mismatched assessment method',c=>c.assessment_history[0].method='fixture-comparison'],
 ['future assessment',c=>c.assessment_history[0].assessed_at='2026-11-16T12:01:00.000Z'],
 ['assessment before observation',c=>c.assessment_history[0].assessed_at='2026-11-16T11:59:00.000Z'],
 ['changed attributed judgment',c=>c.effective_result='contradicted'],
 ['invented not-applicable',c=>c.effective_result='not-applicable'],
 ['missing independence projection',c=>c.independence=null],
 ['missing evidence and needs',c=>{c.evidence=[];c.freshness_checks=[];}],
 ['stale freshness',c=>c.freshness_checks[0].status='stale'],
 ['freshness defect',c=>c.freshness_checks[0].defects=['clock-uncertain']],
 ['missing selected receipt',c=>c.freshness_checks[0].selected_delivery_index=null],
 ['stale observed time',(_c,o)=>o.observed_at='2026-11-16T11:58:00.000Z'],
 ['unknown observed time',(_c,o)=>{o.observed_at=null;o.observed_at_reason='unknown';}],
 ['unknown receipt time',(_c,o)=>{o.receipts[0].received_at=null;o.receipts[0].reason='unknown';}],
 ['reversed receipt',(_c,o)=>o.receipts[0].received_at='2026-11-16T11:59:59.000Z'],
 ['future receipt',(_c,o)=>o.receipts[0].received_at='2026-11-16T12:01:00.000Z'],
 ['later duplicate receipt selection',(c,o)=>{o.receipts.push({...o.receipts[0],delivery_index:31,received_at:'2026-11-16T12:00:29.000Z'});c.freshness_checks[0].selected_delivery_index=31;}],
 ['unresolved required dependency',c=>{c.dependencies=[c.evidence[0].observation];c.dependency_checks=[{dependency:c.dependencies[0],declared_value:false,freshness_seconds:45,effective:'unresolved',defects:['inadequate']}];}],
];
for(const [name,mutate] of retainedGateMutations)test('saved conclusion refuses '+name,()=>{
 const r=evaluateCase(loadCase('AT-10')),c=r.criterion_results.find(c=>c.criterion_id==='risk'),o=r.observation_context.find(o=>o.observation.id==='risk');mutate(c,o);refusesConclusion(r);
});
test('valid negative indeterminate and mechanical disagreement reports retain exact replay',()=>{
 const reports=['AT-05','AT-06','AT-10'].map(id=>evaluateCase(loadCase(id)));
 const source=loadCase('AT-10'),assessment=source.records.find(r=>r.kind==='assessment'&&r.payload.criterion_id==='correctness');
 editRecord(source,assessment,r=>r.payload.recorded_result='contradicted');
 const mechanical=evaluateCase(source),result=mechanical.criterion_results.find(c=>c.criterion_id==='correctness');assert.equal(result.recorded_result,'contradicted');assert.equal(result.effective_result,'supported');reports.push(mechanical);
 const notApplicable=loadCase('AT-10'),declared=notApplicable.records.find(r=>r.kind==='assessment'&&r.payload.criterion_id==='risk');
 editRecord(notApplicable,declared,r=>{r.payload.recorded_result='not-applicable';r.payload.rationale='Fictional criterion does not apply.';});reports.push(evaluateCase(notApplicable));
 for(const report of reports){validateReport(report);for(const format of ['json','text'])assert.deepEqual(replay(report,format),{status:0,output:renderReport(report,format)});}
});

function contextInput(report,root,id='input'){
 const input=structuredClone(root);input.observation={...input.observation,id,producer_epoch:id};input.corrects=null;input.derivation=null;input.provenance='synthetic';input.receipts=input.receipts.map(d=>({...d,delivery_index:30}));report.observation_context.push(input);return input;
}
function derive(root,input){root.provenance='derived';root.derivation={inputs:[input.observation],method_present:true,limitations:[]};}
const relationshipMutations=[
 ['missing exact digest',(r,o)=>derive(o,{observation:{...o.observation,sha256:'0'.repeat(64)}})],
 ['missing exact epoch',(r,o)=>derive(o,{observation:{...o.observation,producer_epoch:'absent'}})],
 ['missing required derivation',(r,o)=>o.provenance='derived'],
 ['missing inferred derivation',(r,o)=>o.meaning_class='inferred'],
 ['empty derivation',(r,o)=>{derive(o,o);o.derivation.inputs=[];}],
 ['blank derivation method',(r,o)=>{derive(o,contextInput(r,o));o.derivation.method_present=false;}],
 ['self derivation cycle',(r,o)=>derive(o,o)],
 ['self correction cycle',(r,o)=>o.corrects=o.observation],
 ['mixed relationship cycle',(r,o)=>{const input=contextInput(r,o);derive(o,input);input.corrects=o.observation;}],
 ['correction scope mismatch',(r,o)=>{const input=contextInput(r,o);input.subject.id='different';o.corrects=input.observation;}],
 ['transitive missing derivation',(r,o)=>{const input=contextInput(r,o);derive(o,input);derive(input,{observation:{...o.observation,id:'absent'}});}],
 ['missing derivation behind historical correction',(r,o)=>{const input=contextInput(r,o);o.corrects=input.observation;derive(input,{observation:{...o.observation,id:'absent'}});input.receipts=[];}],
 ['transitive missing correction',(r,o)=>{const input=contextInput(r,o);derive(o,input);input.corrects={...o.observation,id:'absent'};}],
 ['stale derivation input',(r,o)=>{const input=contextInput(r,o);derive(o,input);input.observed_at='2026-11-16T11:58:00.000Z';}],
 ['unreceived derivation input',(r,o)=>{const input=contextInput(r,o);derive(o,input);input.receipts=[];}],
 ['competing exact identity',(r,o)=>{const input=contextInput(r,o);input.observation={...o.observation,sha256:'0'.repeat(64)};}],
 ['competing sequence',(r,o)=>{const input=contextInput(r,o);input.observation.producer_epoch=o.observation.producer_epoch;}],
 ['source revision conflict',(r,o)=>{const input=contextInput(r,o);input.observation.producer_epoch=o.observation.producer_epoch;input.sequence=99;input.source_revision='different';}],
 ['retained semantic conflict',(r,o)=>r.record_findings.push({record:o.observation,code:'semantic-conflict'})],
 ['historical retained conflict',(r,o)=>{const input=contextInput(r,o);o.corrects=input.observation;r.record_findings.push({record:input.observation,code:'semantic-conflict'});}],
 ['retained non-observation conflict',(r,o)=>{const reference={kind:'promise',namespace:'fictional',id:'input',revision:1,sha256:'0'.repeat(64)};derive(o,{observation:reference});r.record_findings.push({record:reference,code:'content-conflict'});}],
];
for(const [name,mutate] of relationshipMutations)test('saved conclusion refuses observation relationship '+name,()=>{
 const report=evaluateCase(loadCase('AT-10')),root=report.observation_context.find(o=>o.observation.id==='risk');mutate(report,root);refusesConclusion(report);
});
test('historical corrections may be stale and unreceived while derived inputs remain current',()=>{
 const report=evaluateCase(loadCase('AT-10')),root=report.observation_context.find(o=>o.observation.id==='risk'),input=contextInput(report,root),historical=contextInput(report,root,'historical');
 historical.observed_at='2026-11-16T11:58:00.000Z';historical.receipts=[];input.corrects=historical.observation;derive(root,input);
 for(const format of ['json','text'])assert.deepEqual(replay(report,format),{status:0,output:renderReport(report,format)});
});
test('non-observation derivation inputs may be omitted from retained observation context',()=>{
 const source=loadCase('AT-10'),risk=source.records.find(r=>r.kind==='observation'&&r.key.id==='risk'),promise=source.records.find(r=>r.kind==='promise');
 editRecord(source,risk,r=>{r.payload.provenance='derived';r.payload.derivation={inputs:[recordRef(promise)],method:'Fictional source comparison',limitations:[]};});
 const report=evaluateCase(source);assert.equal(report.criterion_results.find(c=>c.criterion_id==='risk').effective_result,'supported');
 for(const format of ['json','text'])assert.equal(replay(report,format).status,0);
});
test('adequacy-only evidence and usable dependency checks enforce observation relationships',()=>{
 for(const consumer of ['adequacy','dependency']){
  const report=evaluateCase(loadCase('AT-10')),criterion=report.criterion_results.find(c=>c.criterion_id==='risk'),root=report.observation_context.find(o=>o.observation.id==='risk'),input=contextInput(report,root);
  derive(input,{observation:{...root.observation,id:'absent'}});
  if(consumer==='adequacy')criterion.adequacy.evidence=[input.observation];
  else {criterion.dependencies=[input.observation];criterion.dependency_checks=[{dependency:input.observation,declared_value:true,freshness_seconds:45,effective:'usable',defects:[]}];}
  refusesConclusion(report);
 }
});
test('all synthetic fixtures preserve JSON and text replay including negative findings',()=>{
 for(let i=1;i<=18;i++){const report=evaluateCase(loadCase('AT-'+String(i).padStart(2,'0')));for(const format of ['json','text'])assert.deepEqual(replay(report,format),{status:0,output:renderReport(report,format)});}
});

const relationshipConsumers=[
 ['known host state','AT-11',r=>r.host_findings[0].declared.implemented.evidence[0]],
 ['known negative host state','AT-11',r=>r.host_findings.find(h=>h.available==='no').declared.available.evidence[0]],
 ['known installed baseline','AT-11',r=>r.baseline_findings[0].installed.declared.evidence[0]],
 ['known absent baseline','AT-11',r=>r.baseline_findings.find(b=>b.installed.effective_state==='absent').installed.declared.evidence[0]],
 ['host qualification context','AT-11',r=>r.host_findings.find(h=>h.qualified==='yes').context.evidence[0]],
 ['response slot','AT-14',r=>r.response_findings[0].evidence[0].reference],
 ['paper scenario','AT-14',r=>r.response_findings[0].trace.observation],
 ['change review','AT-18',r=>r.change_findings[0].review.reference],
];
for(const [name,id,reference] of relationshipConsumers)test('retained relationships gate '+name,()=>{
 const report=evaluateCase(loadCase(id)),ref=reference(report),root=report.observation_context.find(o=>JSON.stringify(o.observation)===JSON.stringify(ref));assert.ok(root);
 derive(root,{observation:{...root.observation,id:'absent',sha256:'0'.repeat(64)}});refusesConclusion(report);
});
test('evaluator-produced correction history can be old and lack receipts',()=>{
 const source=loadCase('AT-10'),risk=source.records.find(r=>r.kind==='observation'&&r.key.id==='risk'),historical=structuredClone(risk);
 historical.key.id='historical';historical.payload.producer.epoch='historical';historical.payload.observed_at='2026-11-16T11:58:00.000Z';source.records.push(historical);
 editRecord(source,risk,r=>r.payload.corrects=recordRef(historical));
 const report=evaluateCase(source);assert.equal(report.criterion_results.find(c=>c.criterion_id==='risk').effective_result,'supported');
 for(const format of ['json','text'])assert.equal(replay(report,format).status,0);
});

test('a cleared response slot with null evidence remains an admission error',()=>{
 const report=evaluateCase(loadCase('AT-14'));report.response_findings[0].evidence[0].reference=null;refusesConclusion(report);
});
test('retained missing non-observation derivation cannot be erased by a saved conclusion',()=>{
 const source=loadCase('AT-10'),risk=source.records.find(r=>r.kind==='observation'&&r.key.id==='risk'),promise=source.records.find(r=>r.kind==='promise');
 editRecord(source,risk,r=>{r.payload.provenance='derived';r.payload.derivation={inputs:[{...recordRef(promise),id:'not-supplied',sha256:'0'.repeat(64)}],method:'Fictional source comparison',limitations:[]};});
 const report=evaluateCase(source),criterion=report.criterion_results.find(c=>c.criterion_id==='risk');assert.equal(criterion.effective_result,'indeterminate');assert.ok(criterion.defects.includes('missing'));validateReport(report);
 criterion.effective_result='supported';criterion.defects=[];refusesConclusion(report);
});
test('current retained non-temporal defects remain blocking',()=>{
 for(const code of ['unknown','inaccessible','digest-mismatch','invalid-evidence','missing']){
  const report=evaluateCase(loadCase('AT-10')),root=report.observation_context.find(o=>o.observation.id==='risk');report.record_findings.push({record:root.observation,code});refusesConclusion(report);
 }
});
test('historical non-relationship defects and informational findings do not block a correction',()=>{
 const report=evaluateCase(loadCase('AT-10')),root=report.observation_context.find(o=>o.observation.id==='risk'),historical=contextInput(report,root,'historical');root.corrects=historical.observation;historical.receipts=[];
 for(const code of ['unknown','inaccessible','digest-mismatch','stale','missing-receipt','clock-uncertain'])report.record_findings.push({record:historical.observation,code});
 for(const code of ['duplicate','correction-linked','sequence-unknown'])report.record_findings.push({record:root.observation,code});
 for(const format of ['json','text'])assert.equal(replay(report,format).status,0);
});
test('historical retained missing non-observation ancestry still blocks a correction',()=>{
 const report=evaluateCase(loadCase('AT-10')),root=report.observation_context.find(o=>o.observation.id==='risk'),historical=contextInput(report,root,'historical');root.corrects=historical.observation;historical.receipts=[];report.record_findings.push({record:historical.observation,code:'missing'});refusesConclusion(report);
});
test('retained timing findings are recomputed under the actual consumer interval',()=>{
 const source=loadCase('AT-10'),risk=source.records.find(r=>r.kind==='observation'&&r.key.id==='risk'),input=structuredClone(risk);
 input.key.id='derived-input';input.payload.producer.epoch='derived-input';input.payload.observed_at='2026-11-16T11:59:50.000Z';input.payload.freshness_seconds=45;source.records.push(input);source.deliveries.push({observation:recordRef(input),receiver:'fictional-reviewer',received_at:'2026-11-16T11:59:51.000Z',reason:null});
 editRecord(source,risk,r=>{r.payload.freshness_seconds=30;r.payload.provenance='derived';r.payload.derivation={inputs:[recordRef(input)],method:'Fictional derivation',limitations:[]};});
 const report=evaluateCase(source);assert.equal(report.criterion_results.find(c=>c.criterion_id==='risk').effective_result,'supported');assert.ok(report.record_findings.some(f=>f.record?.id==='risk'&&f.code==='stale'));
 for(const format of ['json','text'])assert.equal(replay(report,format).status,0);
});
