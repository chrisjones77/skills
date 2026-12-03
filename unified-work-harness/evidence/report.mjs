import { check, encode, LIMITS } from './encoding.mjs';
import { shape, one, label, digest, integer, bool, time, code, list, unique, ref, bindingEvidence, baselineDeclaration, qualificationDeclaration, adoptionProjection, capabilityDeclaration, HOST_STATES, HOST_BOUNDARIES, CHANGE_CAUSES, TRACE_OUTCOMES, TRACE_STOPS, CORRECTION_STOPS, RESPONSE_SLOTS, RECORDING_STATES, traceScenario, artifactRef, DIMENSIONS, RESULTS, same } from './evaluate.mjs';
const codes=x=>list(x,code), refs=x=>list(x,ref,1024);
const nullable=(x,fn)=>{if(x!==null)fn(x);};
function selectedHistoryIsTerminal(history, selected) {
 const counts=new Map();
 for(const h of history){
  if(h.supersedes===null)continue;
  const target=history.find(x=>same(x.assessment,h.supersedes));
  if(!target||same(h.assessment,h.supersedes))return false;
  const key=encode(h.supersedes);counts.set(key,(counts.get(key)??0)+1);
  if(counts.get(key)>1)return false;
 }
 const terminal=history.filter(h=>!counts.has(encode(h.assessment)));
 if(terminal.length!==1||!same(terminal[0].assessment,selected))return false;
 const seen=new Set();let current=terminal[0];
 while(current){const key=encode(current.assessment);if(seen.has(key))return false;seen.add(key);current=current.supersedes?history.find(h=>same(h.assessment,current.supersedes)):null;}
 return seen.size===history.length;
}
export function validateReport(r){
 encode(r,{maxBytes:LIMITS.report});shape(r,'schema case_id synthetic input_sha256 evaluation_at evaluator_revision admission record_findings observation_context binding_findings criterion_results dimensions host_findings baseline_findings response_findings change_findings coverage limitations execution_authorized human_acceptance'.split(' '));check(r.schema==='uwh.assurance.report.v1'&&r.synthetic===true&&r.execution_authorized===false&&r.human_acceptance==='not_established');check(/^AT-(?:0[1-9]|1[0-8])(?:\.[A-Za-z0-9_-]{1,64})?$/.test(r.case_id));digest(r.input_sha256);time(r.evaluation_at);label(r.evaluator_revision);one(r.admission,['valid','invalid']);codes(r.limitations);
 list(r.record_findings,f=>{shape(f,['record','code']);nullable(f.record,ref);code(f.code);},1024);
 const deliveryIds=new Set();let receipts=0;
 list(r.observation_context,o=>{shape(o,['observation','subject','source_revision','sequence','sequence_reason','meaning_class','provenance','coverage','corrects','derivation','observed_at','observed_at_reason','freshness_seconds','receipts']);ref(o.observation,'observation');shape(o.subject,['namespace','id','revision']);label(o.subject.namespace);label(o.subject.id);integer(o.subject.revision);label(o.source_revision);nullable(o.sequence,integer);if(o.sequence===null)code(o.sequence_reason);else check(o.sequence_reason===null);one(o.meaning_class,['required','declared','observed','inferred','proposed']);one(o.provenance,['synthetic','producer-declared','derived']);list(o.coverage,label);nullable(o.corrects,x=>ref(x,'observation'));if(o.derivation!==null){shape(o.derivation,['inputs','method_present','limitations']);list(o.derivation.inputs,ref);bool(o.derivation.method_present);codes(o.derivation.limitations);}nullable(o.observed_at,time);if(o.observed_at===null)code(o.observed_at_reason);else check(o.observed_at_reason===null);integer(o.freshness_seconds);list(o.receipts,d=>{shape(d,['delivery_index','receiver','received_at','reason']);integer(d.delivery_index,0,31);check(!deliveryIds.has(d.delivery_index));deliveryIds.add(d.delivery_index);label(d.receiver);nullable(d.received_at,time);if(d.received_at===null)code(d.reason);else check(d.reason===null);receipts++;},32);});check(receipts<=32);unique(r.observation_context,o=>encode(o.observation));
 list(r.binding_findings,b=>{shape(b,'binding content_binding historical_adoption is_current_assignment current_disposition current_acceptance work_state review_state validity window_at_acceptance window_at_evaluation concerns native_validation_basis'.split(' '));ref(b.binding,'binding');one(b.content_binding,['matched','mismatch','unbound','unsupported']);one(b.historical_adoption,['synthetic-recorded','not-recorded','unknown']);bool(b.is_current_assignment);nullable(b.current_acceptance,a=>{shape(a,['by','assignment_digest','at']);label(a.by);digest(a.assignment_digest);time(a.at);});for(const k of ['current_disposition','work_state','review_state'])label(b[k]);one(b.validity,['not-yet-valid','within-window','expired','withdrawn','superseded','unknown']);for(const k of ['window_at_acceptance','window_at_evaluation'])one(b[k],['within','outside','unknown']);check(b.native_validation_basis==='producer-declared');list(b.concerns,c=>{shape(c,['id','opening_assignment_digest','status','base_revision']);label(c.id);digest(c.opening_assignment_digest);label(c.status);label(c.base_revision);},32);},64);
 // Replay may check retained prerequisites, but cannot authenticate omitted native evidence.
 for(const b of r.binding_findings){
  if(b.historical_adoption!=='unknown')check(b.content_binding==='matched');
  if(b.historical_adoption==='synthetic-recorded')check(b.window_at_acceptance==='within');
 }
 list(r.criterion_results,c=>{shape(c,'promise criterion_id dimension assessment assessment_history recorded_result effective_result basis evidence dependencies dependency_checks freshness_checks adequacy independence_required independence defects assessor limitations'.split(' '));ref(c.promise,'promise');label(c.criterion_id);one(c.dimension,DIMENSIONS);bool(c.independence_required);
 nullable(c.assessment,x=>ref(x,'assessment'));
 list(c.assessment_history,h=>{shape(h,['assessment','recorded_result','assessed_at','assessor','method','supersedes']);ref(h.assessment,'assessment');one(h.recorded_result,RESULTS);time(h.assessed_at);nullable(h.assessor,label);one(h.method,['fixture-comparison','assessor-declaration']);nullable(h.supersedes,x=>ref(x,'assessment'));},8);unique(c.assessment_history,h=>encode(h.assessment));
 if(c.assessment!==null){check(selectedHistoryIsTerminal(c.assessment_history,c.assessment));const selected=c.assessment_history.find(h=>same(h.assessment,c.assessment));check(selected&&selected.recorded_result===c.recorded_result&&selected.assessor===c.assessor);}else check(c.recorded_result===null&&c.assessor===null&&c.adequacy===null&&c.independence===null&&c.effective_result==='indeterminate');
 if(c.adequacy!==null){shape(c.adequacy,['reviewer','result','reason','evidence']);nullable(c.adequacy.reviewer,label);one(c.adequacy.result,['adequate','inadequate','unknown']);code(c.adequacy.reason);list(c.adequacy.evidence,ref);}
 if(c.independence!==null){shape(c.independence,['assessor_shared','source_shared','oracle_shared','tools_shared','basis_present','limitations']);for(const k of ['assessor_shared','source_shared','oracle_shared','tools_shared'])nullable(c.independence[k],bool);bool(c.independence.basis_present);codes(c.independence.limitations);}
 nullable(c.recorded_result,x=>one(x,RESULTS));one(c.effective_result,RESULTS);one(c.basis,['fixture-comparison','assessor-declaration']);list(c.evidence,bindingEvidence);list(c.dependencies,ref);list(c.dependency_checks,d=>{shape(d,['dependency','declared_value','freshness_seconds','effective','defects']);ref(d.dependency);nullable(d.declared_value,bool);integer(d.freshness_seconds);one(d.effective,['usable','unresolved']);codes(d.defects);if(d.effective==='usable'){check(d.dependency.kind==='observation'&&d.declared_value===true&&d.defects.length===0);usableObservation(d.dependency,d.freshness_seconds);}else check(d.defects.length>0);});check(c.dependencies.length===c.dependency_checks.length);for(let i=0;i<c.dependencies.length;i++)check(same(c.dependencies[i],c.dependency_checks[i].dependency));if(c.effective_result!=='indeterminate')check(c.dependency_checks.every(d=>d.effective==='usable'));unique(c.evidence,e=>e.need_id);codes(c.defects);nullable(c.assessor,label);codes(c.limitations);
  list(c.freshness_checks,f=>{shape(f,'need_id observation selected_delivery_index criterion_seconds observation_seconds effective_seconds status defects'.split(' '));label(f.need_id);nullable(f.observation,x=>ref(x,'observation'));const bound=c.evidence.find(b=>b.need_id===f.need_id);if(bound)check(f.observation!==null&&same(f.observation,bound.observation));else check(f.observation===null);integer(f.criterion_seconds);nullable(f.observation_seconds,integer);nullable(f.effective_seconds,integer);if(f.observation_seconds!==null)check(f.effective_seconds===Math.min(f.criterion_seconds,f.observation_seconds));else check(f.effective_seconds===null);one(f.status,['fresh','stale','clock-uncertain','missing']);codes(f.defects);const context=r.observation_context.find(o=>f.observation&&same(o.observation,f.observation));if(f.status!=='missing')check(context);if(context)check(f.observation_seconds===context.freshness_seconds);if(f.selected_delivery_index!==null){integer(f.selected_delivery_index,0,31);check(context?.receipts.some(d=>d.delivery_index===f.selected_delivery_index));}if(f.observation===null)check(f.status==='missing'&&f.selected_delivery_index===null);});unique(c.freshness_checks,f=>f.need_id);for(const d of c.dependency_checks)if(c.freshness_checks.length)check(c.freshness_checks.every(f=>f.criterion_seconds===d.freshness_seconds));for(const bound of c.evidence)check(c.freshness_checks.some(f=>f.need_id===bound.need_id)||c.defects.includes('selector-mismatch'));
  // Replay checks retained evidence gates, not source authenticity or omitted facts.
  if(c.effective_result!=='indeterminate'){
   const selected=c.assessment_history.find(h=>same(h.assessment,c.assessment));
   check(c.defects.length===0&&selected&&selected.method===c.basis&&selected.assessed_at<=r.evaluation_at&&c.assessor!==null);
   check(c.adequacy!==null&&c.adequacy.result==='adequate'&&c.adequacy.reviewer!==null&&c.adequacy.evidence.length>0&&c.independence!==null);
   if(c.independence_required)check(c.independence.basis_present&&['assessor_shared','source_shared','oracle_shared','tools_shared'].every(k=>c.independence[k]===false));
   check(c.evidence.length>0&&c.freshness_checks.length===c.evidence.length);
   const limit=c.freshness_checks[0].criterion_seconds;
   for(const f of c.freshness_checks){
    check(f.criterion_seconds===limit&&f.status==='fresh'&&f.defects.length===0);
    const {o,selected:delivery,seconds}=usableObservation(f.observation,limit);
    check(f.selected_delivery_index===delivery&&f.effective_seconds===seconds&&o.observed_at<=selected.assessed_at);
   }
   for(const reference of c.adequacy.evidence)if(reference.kind==='observation')usableObservation(reference,limit);
   if(c.basis==='assessor-declaration'||c.recorded_result==='not-applicable')check(c.effective_result===c.recorded_result);
   else check(['supported','contradicted'].includes(c.effective_result));
  }
 },512);unique(r.criterion_results,c=>encode([c.promise,c.criterion_id]));
 shape(r.dimensions,DIMENSIONS);for(const d of DIMENSIONS){list(r.dimensions[d],c=>{shape(c,['promise','criterion_id']);ref(c.promise,'promise');label(c.criterion_id);check(r.criterion_results.some(x=>x.dimension===d&&x.criterion_id===c.criterion_id&&same(x.promise,c.promise)));},512);unique(r.dimensions[d],x=>encode(x));}for(const c of r.criterion_results)check(r.dimensions[c.dimension].some(x=>x.criterion_id===c.criterion_id&&same(x.promise,c.promise)));
 list(r.host_findings,h=>{
  shape(h,['host','capability','components','declared','context','basis','state_defects','implemented','available','qualified','authorized','defects']);ref(h.host,'host');label(h.capability);list(h.components,label);unique(h.components);check(h.basis==='producer-declared');codes(h.defects);shape(h.declared,HOST_STATES);shape(h.state_defects,HOST_STATES);for(const v of Object.values(h.state_defects))codes(v);
  for(const k of HOST_STATES){capabilityDeclaration(h.declared[k]);one(h[k],['yes','no','unknown']);if(h[k]!=='unknown'){check(h[k]===h.declared[k].value&&h.state_defects[k].length===0);check(h.declared[k].evidence.length>0);}}
  const c=h.context;shape(c,['host_id','runtime','adapter','contract_families','intended_use','qualification_at','invalidators','evidence','boundary_present','changes']);label(c.host_id);for(const k of ['runtime','adapter']){shape(c[k],['name','version']);label(c[k].name);label(c[k].version);}list(c.contract_families,label);label(c.intended_use);nullable(c.qualification_at,time);list(c.invalidators,label);list(c.evidence,ref);shape(c.boundary_present,HOST_BOUNDARIES);Object.values(c.boundary_present).forEach(bool);
  list(c.changes,x=>{shape(x,['observation','components','causes','defects']);ref(x.observation,'observation');check(c.evidence.some(e=>same(e,x.observation)));list(x.components,label);unique(x.components);list(x.causes,v=>one(v,[...CHANGE_CAUSES,'unknown']));check(x.causes.length>0);unique(x.causes);codes(x.defects);});
 },1024);unique(r.host_findings,h=>encode([h.host,h.capability]));

 list(r.baseline_findings,b=>{shape(b,['host','host_id','intended_use','component','installed','candidate','qualification','adoption','basis','defects']);ref(b.host,'host');label(b.host_id);label(b.intended_use);label(b.component);check(b.basis==='producer-declared');codes(b.defects);for(const k of ['installed','candidate']){shape(b[k],['declared','effective_state','defects']);baselineDeclaration(b[k].declared);one(b[k].effective_state,['present','absent','unknown']);codes(b[k].defects);}shape(b.qualification,['declared','effective_state','defects']);qualificationDeclaration(b.qualification.declared);one(b.qualification.effective_state,['yes','no','unknown']);codes(b.qualification.defects);shape(b.adoption,['decision','declared','evidence','effective_disposition','defects']);list(b.adoption.evidence,ref);nullable(b.adoption.decision,x=>ref(x,'adoption-decision'));nullable(b.adoption.declared,adoptionProjection);one(b.adoption.effective_disposition,['proposed','accepted','rejected','deferred','unknown']);codes(b.adoption.defects);if(b.adoption.decision===null||b.adoption.declared===null)check(b.adoption.effective_disposition==='unknown');},1024);
 function support(references,host,hostId,subjects){
  check(references.length>0);
  for(const reference of references){const {o}=usableObservation(reference);check(o&&o.observation.namespace===host.namespace&&o.subject.namespace===hostId&&o.subject.revision===host.revision&&subjects.includes(o.subject.id)&&!o.coverage.some(x=>x.startsWith('change:')));}
 }
 unique(r.baseline_findings,b=>encode([b.host,b.component]));
 for(const b of r.baseline_findings){
  for(const h of r.host_findings.filter(h=>same(h.host,b.host)))check(b.host_id===h.context.host_id&&b.intended_use===h.context.intended_use);
  for(const k of ['installed','candidate','qualification'])if(b[k].effective_state!=='unknown')support(b[k].declared.evidence,b.host,b.host_id,[b.component]);
  for(const k of ['installed','candidate'])if(b[k].effective_state!=='unknown')check(b[k].effective_state===b[k].declared.state&&b[k].defects.length===0&&b[k].declared.evidence.length>0);
  if(b.qualification.effective_state!=='unknown'){
   const q=b.qualification;check(q.effective_state===q.declared.state&&q.defects.length===0&&q.declared.evidence.length>0&&q.declared.at!==null&&q.declared.at<=r.evaluation_at&&q.declared.identity!==null&&q.declared.intended_use===b.intended_use);
   check(['installed','candidate'].some(k=>b[k].effective_state==='present'&&same(q.declared.identity,b[k].declared.identity)));
  }
  if(b.adoption.effective_disposition!=='unknown'){
   const a=b.adoption;support(a.evidence,b.host,b.host_id,[b.component]);check(a.declared.intended_use===b.intended_use);check(a.defects.length===0&&a.declared!==null&&a.effective_disposition===a.declared.disposition&&a.declared.decided_at<=r.evaluation_at&&b.candidate.effective_state==='present');
   check(a.declared.component===b.component&&a.declared.candidate_revision===b.candidate.declared.identity.revision&&a.declared.candidate_digest===b.candidate.declared.identity.sha256);
   for(const h of r.host_findings.filter(h=>same(h.host,b.host)))check(a.declared.intended_use===h.context.intended_use);
  }
 }
 for(const h of r.host_findings){
  for(const key of HOST_STATES)if(h[key]!=='unknown')support(h.declared[key].evidence,h.host,h.context.host_id,[h.context.host_id,...h.components]);
  const allComponents=r.baseline_findings.filter(b=>same(b.host,h.host)).map(b=>b.component);
  for(const change of h.context.changes){
   check(change.components.every(component=>allComponents.includes(component)));
   const o=r.observation_context.find(o=>same(o.observation,change.observation));
   if(change.causes.includes('unknown')){check(same([...change.components].sort(),[...allComponents].sort())&&change.defects.length>0);}
   else {
    if(change.defects.length===0)usableObservation(change.observation);
    check(o&&o.observation.namespace===h.host.namespace&&o.subject.namespace===h.context.host_id&&o.subject.revision===h.host.revision&&o.meaning_class==='observed');
    const targets=o.subject.id===h.context.host_id?allComponents:[o.subject.id];check(same([...change.components].sort(),[...targets].sort()));
    const causes=[...new Set(o.coverage.filter(x=>x.startsWith('change:')).map(x=>x.slice(7)))];check(same([...change.causes].sort(),causes.sort())&&!change.defects.some(d=>d.endsWith('conflict')));
   }
  }
  for(const other of r.host_findings.filter(x=>same(x.host,h.host)))check(same(h.context,other.context));
  const baselines=h.components.map(component=>r.baseline_findings.find(b=>same(b.host,h.host)&&b.component===component));
  const hostEvidence=h.context.evidence.map(e=>r.observation_context.find(o=>same(o.observation,e)));
  for(const o of hostEvidence)if(o?.coverage.some(x=>x.startsWith('change:')))check(h.context.changes.some(x=>same(x.observation,o.observation)));
  const changes=h.context.changes.filter(x=>x.components.some(component=>h.components.includes(component)));
  if(h.available==='yes')check(baselines.length>0&&baselines.every(b=>b?.installed.effective_state==='present'));
  if(h.qualified==='yes'){
   support(h.context.evidence.filter(e=>!h.context.changes.some(x=>same(x.observation,e))),h.host,h.context.host_id,[h.context.host_id]);
   check(hostEvidence.some(o=>o&&o.observation.namespace===h.host.namespace&&o.subject.namespace===h.context.host_id&&o.subject.id===h.context.host_id&&o.subject.revision===h.host.revision&&!o.coverage.some(x=>x.startsWith('change:'))));
   check(changes.length===0&&h.context.qualification_at!==null&&h.context.qualification_at<=r.evaluation_at&&h.context.contract_families.length>0&&Object.values(h.context.boundary_present).every(Boolean));
   check(baselines.length>0&&baselines.every(b=>b?.installed.effective_state==='present'&&b.qualification.effective_state==='yes'&&same(b.qualification.declared.identity,b.installed.declared.identity)&&b.qualification.declared.intended_use===h.context.intended_use&&b.qualification.declared.at<=h.context.qualification_at));
  }
  if(h.authorized==='yes')check(h.context.boundary_present.identity_basis&&!changes.some(x=>x.causes.some(c=>['permission','intended-use','unknown'].includes(c))));
 }
 // Only relationships visible in the saved projection are checked. Other
 // record kinds are intentionally not retained; this does not authenticate them.
 function observationRelationships(reference,active=new Set(),seen=new Set()){
  check(reference!==null);
  check(!r.record_findings.some(f=>f.record&&same(f.record,reference)&&(f.code.endsWith('conflict')||['missing','invalid-evidence'].includes(f.code))));
  if(reference.kind!=='observation')return;
  const key=encode(reference);check(!active.has(key));if(seen.has(key))return;
  const o=r.observation_context.find(o=>same(o.observation,reference));check(o);
  const logical=x=>encode([x.namespace,x.producer_id,x.producer_epoch,x.id,x.revision]);
  check(r.observation_context.filter(x=>logical(x.observation)===logical(reference)).length===1);
  for(const other of r.observation_context){
   const sameEpoch=other.observation.namespace===reference.namespace&&other.observation.producer_id===reference.producer_id&&other.observation.producer_epoch===reference.producer_epoch;
   if(sameEpoch){check(other.source_revision===o.source_revision);if(o.sequence!==null&&other.sequence===o.sequence)check(logical(other.observation)===logical(reference));}
  }
  active.add(key);seen.add(key);
  if(o.meaning_class==='inferred'||o.provenance==='derived')check(o.derivation!==null);
  if(o.corrects!==null){
   const predecessor=r.observation_context.find(x=>same(x.observation,o.corrects));check(predecessor&&same(predecessor.subject,o.subject));
   observationRelationships(o.corrects,active,seen);
  }
  if(o.derivation!==null){check(o.derivation.inputs.length>0&&o.derivation.method_present);for(const input of o.derivation.inputs)observationRelationships(input,active,seen);}
  active.delete(key);
 }
 function usableObservation(reference,limit,seen=new Set()){
  observationRelationships(reference);
  check(!r.record_findings.some(f=>f.record&&same(f.record,reference)&&!['duplicate','correction-linked','sequence-unknown','stale','missing-receipt','clock-uncertain'].includes(f.code)));
  const o=r.observation_context.find(o=>same(o.observation,reference));check(o&&o.observed_at!==null&&o.observed_at<=r.evaluation_at&&o.receipts.length>0);
  check(o.receipts.every(d=>d.received_at!==null&&d.received_at>=o.observed_at&&d.received_at<=r.evaluation_at));
  const ordered=[...o.receipts].sort((a,b)=>a.received_at.localeCompare(b.received_at)||a.delivery_index-b.delivery_index),seconds=Math.min(limit??o.freshness_seconds,o.freshness_seconds);
  check((Date.parse(r.evaluation_at)-Date.parse(o.observed_at))/1000<=seconds&&(Date.parse(r.evaluation_at)-Date.parse(ordered[0].received_at))/1000<=seconds);
  // Corrections retain historical provenance without renewing its age. Only
  // derivation inputs must also be current under the original consumer limit.
  const key=encode(reference);
  if(!seen.has(key)){seen.add(key);for(const input of o.derivation?.inputs??[])if(input.kind==='observation')usableObservation(input,limit??o.freshness_seconds,seen);}
  return {o,selected:ordered[0].delivery_index,seconds};
 }
 function slot(row,owner,sources,limit){
  shape(row,['slot','reference','observer','value','artifacts','freshness','defects']);list(row.artifacts,artifactRef);if(row.freshness!==null){const f=row.freshness;shape(f,['limit_seconds','selected_delivery_index','observation_seconds','effective_seconds','status','defects']);integer(f.limit_seconds);nullable(f.selected_delivery_index,x=>integer(x,0,31));nullable(f.observation_seconds,integer);nullable(f.effective_seconds,integer);one(f.status,['fresh','stale','clock-uncertain','missing']);codes(f.defects);}one(row.slot,[...RESPONSE_SLOTS,'change-review']);nullable(row.reference,x=>ref(x,'observation'));nullable(row.observer,label);codes(row.defects);
  const allowed=row.slot==='recording'?RECORDING_STATES:row.slot==='paper-trace'?['hypothetical']:row.slot==='change-review'?['material','non-material']:[true];if(row.value!==null)one(row.value,allowed);
  if(row.reference!==null)check(sources.some(x=>same(x,row.reference)));
  if(!row.defects.length){const {o,selected,seconds}=usableObservation(row.reference,limit);check(row.freshness&&row.freshness.status==='fresh'&&row.freshness.defects.length===0&&row.freshness.limit_seconds===(limit??o.freshness_seconds)&&row.freshness.observation_seconds===o.freshness_seconds&&row.freshness.effective_seconds===seconds&&row.freshness.selected_delivery_index===selected);check(o&&row.observer!==null&&row.value!==null&&o.observation.namespace===owner.namespace&&o.subject.namespace===owner.id&&o.subject.revision===owner.revision&&o.subject.id===row.slot&&o.meaning_class==='declared');}
 }
 list(r.response_findings,x=>{
  shape(x,['policy','promise','qualification','basis','responder','response_seconds','authority_refs','structure','evidence','recording','urgent','correction','trace','scenarios','defects','execution_authorized']);ref(x.policy,'response-policy');ref(x.promise,'promise');one(x.qualification,['proposed-qualified','unqualified']);check(x.basis==='hypothetical-review'&&x.execution_authorized===false);nullable(x.responder,label);nullable(x.response_seconds,integer);list(x.authority_refs,ref);codes(x.defects);
  shape(x.structure,['trigger','decision_rule','enforcement_point','expected_measure','recording_failure','urgent_route','bypass_assumptions']);Object.values(x.structure).forEach(bool);
  if(x.correction!==null){const q=x.correction;shape(q,['structure','observation_seconds','max_attempts','max_elapsed_seconds','resource_budget','stop_rules','recovery_role','recovery_authority','prerequisite_evidence']);shape(q.structure,['targets','admissible_starts','environment_assumptions','invariants','permitted_corrections','progress_measure']);Object.values(q.structure).forEach(bool);for(const k of ['observation_seconds','max_attempts','max_elapsed_seconds'])integer(q[k]);shape(q.resource_budget,['unit','maximum']);label(q.resource_budget.unit);integer(q.resource_budget.maximum);list(q.stop_rules,v=>one(v,CORRECTION_STOPS));label(q.recovery_role);list(q.recovery_authority,ref);list(q.prerequisite_evidence,ref);}
  list(x.evidence,e=>{const source=['applicability','paper-trace'].includes(e.slot)?x.correction?.prerequisite_evidence:e.slot==='recovery-authority'?x.correction?.recovery_authority:x.authority_refs;check(source);slot(e,x.policy,source,x.correction?.observation_seconds);},7);unique(x.evidence,e=>e.slot);check(same(x.evidence.map(e=>e.slot),x.correction?RESPONSE_SLOTS:RESPONSE_SLOTS.slice(0,4)));
  const recording=x.evidence.find(e=>e.slot==='recording'),urgent=x.evidence.find(e=>e.slot==='urgent-authority');
  shape(x.recording,['declared','effective','defects']);nullable(x.recording.declared,v=>one(v,RECORDING_STATES));one(x.recording.effective,[...RECORDING_STATES,'unknown']);codes(x.recording.defects);check(x.recording.declared===recording.value&&same(x.recording.defects,recording.defects)&&x.recording.effective===(recording.defects.length?'unknown':recording.value));
  shape(x.urgent,['authority','route_present','execution_authorized']);one(x.urgent.authority,['declared','unknown']);check(x.urgent.execution_authorized===false&&x.urgent.route_present===x.structure.urgent_route&&x.urgent.authority===(urgent.defects.length||!x.structure.urgent_route?'unknown':'declared'));
  if(x.trace!==null){shape(x.trace,['observation','artifact']);ref(x.trace.observation,'observation');artifactRef(x.trace.artifact);const paper=x.evidence.find(e=>e.slot==='paper-trace');check(x.correction&&same(x.trace.observation,paper.reference)&&paper.artifacts.length===1&&same(paper.artifacts[0],x.trace.artifact));}
  list(x.scenarios,s=>{
   shape(s,['id','assessor','assessed_at','declared_outcome','applicable','attempts','elapsed_seconds','resource_used','resource_unit','declared_stop','declared_recovery','effective_disposition','stop','recovery','defects']);
   traceScenario({id:s.id,assessor:s.assessor,assessed_at:s.assessed_at,outcome:s.declared_outcome,applicable:s.applicable,attempts:s.attempts,elapsed_seconds:s.elapsed_seconds,resource_used:s.resource_used,resource_unit:s.resource_unit,stop:s.declared_stop,recovery:s.declared_recovery});one(s.effective_disposition,[...TRACE_OUTCOMES,'indeterminate']);one(s.stop,[...TRACE_STOPS,'review-required']);one(s.recovery,['none','review','reconcile']);codes(s.defects);check(x.correction&&x.trace);
   const unknown=s.attempts.some(a=>a.effect==='unknown');
   if(s.defects.length)check(s.effective_disposition==='indeterminate'&&s.stop===(unknown?'unknown-effect':'review-required')&&s.recovery===(unknown?'reconcile':'review'));
   else {usableObservation(x.trace.observation,x.correction.observation_seconds);check(s.effective_disposition===s.declared_outcome&&s.stop===s.declared_stop&&s.recovery===s.declared_recovery);const q=x.correction,o=r.observation_context.find(o=>same(o.observation,x.trace.observation));check(o&&o.observed_at!==null&&s.assessed_at<=o.observed_at&&s.assessed_at<=r.evaluation_at);check(s.attempts.length<=q.max_attempts&&s.elapsed_seconds<=q.max_elapsed_seconds&&s.resource_used<=q.resource_budget.maximum&&s.resource_unit===q.resource_budget.unit);const expectedStop={'target-reached':'target-reached','stable-but-wrong':'no-progress',oscillation:'oscillation',regression:'regression','no-progress':'no-progress',blocked:'applicability-failure',exhausted:'budget-exhausted','unknown-effect':'unknown-effect','out-of-envelope':'applicability-failure'}[s.declared_outcome];
    check(s.stop===expectedStop&&s.recovery===(s.declared_outcome==='target-reached'?'none':s.declared_outcome==='unknown-effect'?'reconcile':'review'));
    if(['blocked','out-of-envelope'].includes(s.declared_outcome))check(s.applicable!==true);else if(s.declared_outcome!=='unknown-effect')check(s.applicable===true);
    check(unknown===(s.declared_outcome==='unknown-effect'));
    if(s.declared_outcome==='exhausted')check(s.attempts.length===q.max_attempts||s.elapsed_seconds===q.max_elapsed_seconds||s.resource_used===q.resource_budget.maximum);}
  },9);unique(x.scenarios,s=>s.id);
  if(x.qualification==='proposed-qualified'){for(const reference of [...x.authority_refs,...(x.correction?.prerequisite_evidence??[]),...(x.correction?.recovery_authority??[])])if(reference.kind==='observation')usableObservation(reference,x.correction?.observation_seconds);check(x.defects.length===0&&x.responder!==null&&x.response_seconds!==null&&Object.values(x.structure).every(Boolean));check(r.criterion_results.some(c=>same(c.promise,x.promise)));check(x.evidence.filter(e=>e.slot!=='urgent-authority').every(e=>e.defects.length===0));check(x.recording.effective!=='required-failed');if(x.correction)check(Object.values(x.correction.structure).every(Boolean)&&CORRECTION_STOPS.every(s=>x.correction.stop_rules.includes(s))&&x.scenarios.length>0&&x.scenarios.every(s=>s.defects.length===0));}
 },64);unique(r.response_findings,x=>encode(x.policy));
 list(r.change_findings,x=>{
  shape(x,['proposal','target','affected_promises','evidence','review','review_role','declared_requalification','requalification','status','basis','defects']);ref(x.proposal,'change-proposal');ref(x.target);list(x.affected_promises,y=>ref(y,'promise'));list(x.evidence,ref);label(x.review_role);one(x.declared_requalification,['required','not-required','unknown']);one(x.requalification,['required','not-required','unknown']);check(x.status==='proposed-not-applied'&&x.basis==='producer-declared');codes(x.defects);slot(x.review,x.proposal,x.evidence);check(x.review.slot==='change-review');
  if(x.requalification!=='unknown'){for(const reference of x.evidence)if(reference.kind==='observation')usableObservation(reference);check(x.review.defects.length===0&&x.affected_promises.length>0&&x.affected_promises.every(p=>r.criterion_results.some(c=>same(c.promise,p))));check(x.defects.every(d=>d==='requalification-required'));if(x.review.value==='material')check(x.requalification==='required');else check(x.requalification===x.declared_requalification);if(x.target.kind==='promise')check(x.affected_promises.some(p=>same(p,x.target)));if(x.target.kind==='response-policy'){const policy=r.response_findings.find(p=>same(p.policy,x.target));check(policy&&x.affected_promises.some(p=>same(p,policy.promise)));}}
 },64);unique(r.change_findings,x=>encode(x.proposal));
 shape(r.coverage,['required','present','missing','conflicting','terminal_complete']);for(const k of ['required','present','missing','conflicting'])list(r.coverage[k],x=>ref(x,'observation'));one(r.coverage.terminal_complete,['unknown','incomplete','claimed-complete']);
 if(r.admission==='invalid'){for(const k of ['observation_context','binding_findings','criterion_results','host_findings','baseline_findings','response_findings','change_findings'])check(r[k].length===0);for(const d of DIMENSIONS)check(r.dimensions[d].length===0);for(const k of ['required','present','missing','conflicting'])check(r.coverage[k].length===0);}
 return r;
}
const DESCRIPTIONS=Object.freeze({
 'missing-capacity':'Response timing or capacity is unresolved.',
 'recording-required':'Required recording is unavailable; this dependent proposal remains held.',
 'budget-exceeded':'The hypothetical trace exceeds a declared bound; consumed attempts remain retained.',
 'requalification-required':'Changed assumptions require separately reviewed qualification before dependent use.',
 'fidelity-unqualified':'This synthetic digital shadow does not establish real-world coverage, model fidelity or fitness as a digital twin.',
 'unknown':'The supplied evidence does not establish this state.',
 'missing':'A required record or value was not supplied.',
 'inaccessible':'Referenced evidence is unavailable to this evaluation.',
 'stale':'Evidence exceeds its declared age limit.',
 'clock-uncertain':'Supplied times do not establish a reliable freshness result.',
 'duplicate':'An identical record was redelivered; its projection is shown once.',
 'content-conflict':'Different content claims the same logical identity.',
 'sequence-conflict':'Different observations claim the same source sequence position.',
 'digest-mismatch':'Supplied bytes do not match the stated digest.',
 'incompatible':'The selected interface cannot preserve the required meaning.',
 'not-implemented':'This increment does not assess this later-stage behavior.',
 'synthetic-only':'All inputs and outcomes are fictional test evidence.',
 'producer-declared':'This is an attributed declaration, not authenticated execution evidence.',
 'unbound':'No exact content binding was established.',
 'unsupported':'This projection or interface is outside the supported slice.',
 'mismatch':'The supplied associations disagree.',
 'invalid':'The supplied structure is invalid.',
 'size':'A declared byte or count limit was exceeded.',
 'depth':'The nesting limit was exceeded.',
 'encoding':'The input encoding is invalid or ambiguous.',
 'number':'The value is not an exact safe integer.',
 'duplicate-key':'An object repeats a decoded key.',
 'missing-dimension':'A required assurance dimension has no criterion.',
 'missing-owner':'The accountable role is unresolved.',
 'missing-authority':'Necessary authority evidence is unresolved.',
 'missing-qualification':'Necessary qualification evidence is unresolved.',
 'changed-baseline':'The baseline changed and dependent qualification needs review.',
 'scope-mismatch':'The evidence belongs to a different scope.',
 'absent':'The declaration reports absence.',
 'no-response':'No matching recipient response is recorded.',
 'no-predecessor':'No predecessor is claimed.',
 'no-correction':'No correction is claimed.',
 'missing-evidence':'Necessary evidence is missing.',
 'shared-assumptions':'The review shares material tools or assumptions.',
 'semantic-conflict':'Supplied observations disagree about the same subject and meaning.',
 'epoch-conflict':'A source revision changed without a distinct producer epoch.',
 'invalid-evidence':'Evidence or its dependency relationship is invalid.',
 'correction-linked':'A correction is linked without erasing its predecessor.',
 'sequence-unknown':'Source-local sequence continuity is unknown.',
 'missing-receipt':'No receipt was supplied for the required observation.',
 'missing-assessment':'A required assessment or named reviewer is absent.',
 'assessment-conflict':'Assessment selection is unresolved; no timestamp wins.',
 'selector-mismatch':'The evidence does not match its predeclared need.',
 'inadequate':'The declared evidence adequacy or rationale is insufficient.',
 'independence-unestablished':'Required independence has not been established.'
});
export function renderReport(r,format='text'){
 validateReport(r);
 one(format,['json','text']);
 const json=encode(r,{maxBytes:LIMITS.report});
 if(format==='json')return json;
 const lines=['Synthetic digital shadow evidence only; no execution authority or human acceptance.',
  `Case ${r.case_id}; assessed at ${r.evaluation_at}.`];
 for(const b of r.binding_findings){
  lines.push(`Binding ${b.binding.namespace}:${b.binding.id}: ${b.content_binding}; historical adoption ${b.historical_adoption}.`,
   `Current assignment: ${b.is_current_assignment}; current disposition ${b.current_disposition}; work ${b.work_state}; review ${b.review_state}.`,
   `Validity ${b.validity}; review window at acceptance ${b.window_at_acceptance}, at evaluation ${b.window_at_evaluation}; concerns ${b.concerns.length}.`);
 }
 for(const c of r.criterion_results){
  const basis=c.basis==='fixture-comparison'?'mechanical comparison of supplied fictional facts':'attributed assessor declaration after mechanical evidence gates';
  lines.push(`${c.dimension}/${c.criterion_id}: ${c.effective_result}; recorded ${c.recorded_result??'unknown'}; basis: ${basis}.`);
 }
 for(const h of r.host_findings)lines.push(`Host ${h.context.host_id}/${h.capability}: implemented ${h.implemented}; available ${h.available}; qualified ${h.qualified}; authorized ${h.authorized}; basis: simulated host declaration.`);
 for(const b of r.baseline_findings)lines.push(`Component ${b.component}: installed ${b.installed.effective_state} (${b.installed.declared.identity?.revision??'unknown'}); candidate ${b.candidate.effective_state} (${b.candidate.declared.identity?.revision??'unknown'}); qualification ${b.qualification.effective_state} for ${b.qualification.declared.identity?.revision??'unknown'}/${b.qualification.declared.intended_use}; simulated adoption ${b.adoption.effective_disposition}.`);
 for(const p of r.response_findings){lines.push(`Response ${p.policy.id}: ${p.qualification}; hypothetical review only, no correction or convergence established.`);for(const s of p.scenarios)lines.push(`Paper scenario ${s.id}: ${s.effective_disposition}; consumed attempts ${s.attempts.length}; stop ${s.stop}; recovery ${s.recovery}; attributed to ${s.assessor}.`);}
 for(const p of r.change_findings)lines.push(`Change ${p.proposal.id} targets ${p.target.namespace}:${p.target.id}; ${p.status}; requalification ${p.requalification}; affected promises ${p.affected_promises.map(x=>x.id).join(', ')}.`);
 // Include the complete closed projection so text never loses metadata needed
 // for review. No source artifact, note or free-form payload is available here.
 lines.push('Recorded fields:',JSON.stringify(JSON.parse(json),null,2));
 const used=new Set();
 function collect(value,key){
  if(Array.isArray(value)){for(const v of value)collect(v,key);}
  else if(value&&typeof value==='object'){for(const [k,v] of Object.entries(value))collect(v,k);}
  else if(['code','reason','defects','limitations','observed_at_reason'].includes(key)&&typeof value==='string')used.add(value);
 }
 collect(r,'');
 for(const c of [...used].sort())lines.push(`${c}: ${DESCRIPTIONS[c]}`);
 const result=lines.join('\n')+'\n';
 check(Buffer.byteLength(result)<=LIMITS.report,'size');
 return result;
}
