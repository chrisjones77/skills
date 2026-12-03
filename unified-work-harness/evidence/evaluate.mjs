import { check, encode, parseStrict, hashRaw, hashRecord, LIMITS, AssuranceError } from './encoding.mjs';
export const KINDS=['promise','binding','native-check','claim','observation','assessment','host','response-policy','adoption-decision','change-proposal'];
export const DIMENSIONS=['mission','obligations','risk','correctness'];
export const RESULTS=['supported','contradicted','indeterminate','not-applicable'];
export const CODES=['unknown','missing','inaccessible','stale','clock-uncertain','duplicate','content-conflict','sequence-conflict','digest-mismatch','incompatible','not-implemented','synthetic-only','producer-declared','unbound','unsupported','mismatch','invalid','size','depth','encoding','number','duplicate-key','missing-dimension','missing-owner','missing-authority','missing-qualification','changed-baseline','scope-mismatch','absent','no-response','no-predecessor','no-correction','missing-evidence','shared-assumptions','semantic-conflict','epoch-conflict','invalid-evidence','correction-linked','sequence-unknown','missing-receipt','missing-assessment','assessment-conflict','selector-mismatch','inadequate','independence-unestablished','requalification-required','missing-capacity','recording-required','budget-exceeded','fidelity-unqualified'];
export function shape(x,keys){check(x&&typeof x==='object'&&!Array.isArray(x));check(Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)));}
export const one=(x,values)=>check(values.includes(x));
export const label=x=>check(typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(x));
export const text=x=>check(typeof x==='string'&&x.length>0&&Buffer.byteLength(x)<=2048);
export const digest=x=>check(typeof x==='string'&&/^[a-f0-9]{64}$/.test(x));
export const integer=(x,min=1,max=Number.MAX_SAFE_INTEGER)=>check(Number.isSafeInteger(x)&&!Object.is(x,-0)&&x>=min&&x<=max);
export const bool=x=>check(typeof x==='boolean');
export function time(x){check(typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x));check(Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x);}
export const code=x=>one(x,CODES);
export function list(x,fn=label,max=16){check(Array.isArray(x)&&x.length<=max);x.forEach(y=>fn(y));}
export function unique(x,key=x=>x){check(new Set(x.map(key)).size===x.length);}
export function ref(x,kind){shape(x,['kind','namespace','id','revision','sha256',...(x?.kind==='observation'?['producer_id','producer_epoch']:[])]);one(x.kind,KINDS);if(kind)check(x.kind===kind);label(x.namespace);label(x.id);integer(x.revision);digest(x.sha256);if(x.kind==='observation'){label(x.producer_id);label(x.producer_epoch);check(x.revision===1);}}
export function artifactRef(x){shape(x,['label','sha256','digest_scope']);label(x.label);digest(x.sha256);check(x.digest_scope==='raw-utf8');}
const references=x=>list(x,ref), codes=x=>list(x,code), prose=x=>list(x,text);
function subject(x){shape(x,['namespace','id','revision']);label(x.namespace);label(x.id);integer(x.revision);}
function work(x){shape(x,['namespace','id','assignment_revision']);label(x.namespace);label(x.id);integer(x.assignment_revision,1,3);}
function need(x){shape(x,['id','subject','source_namespace','meaning_class']);label(x.id);subject(x.subject);label(x.source_namespace);one(x.meaning_class,['required','declared','observed','inferred','proposed']);}
export function bindingEvidence(x){shape(x,['need_id','observation','artifact']);label(x.need_id);ref(x.observation,'observation');if(x.artifact!==null)artifactRef(x.artifact);}
function criterion(x){shape(x,['id','dimension','statement','method','required_evidence','freshness_seconds','independence_required']);label(x.id);one(x.dimension,DIMENSIONS);text(x.statement);one(x.method,['fixture-comparison','assessor-declaration']);list(x.required_evidence,need);unique(x.required_evidence,x=>x.id);integer(x.freshness_seconds);bool(x.independence_required);}
export function baselineIdentity(x){shape(x,['revision','sha256']);label(x.revision);digest(x.sha256);}
export function baselineDeclaration(x){shape(x,['state','identity','evidence','reason']);one(x.state,['present','absent','unknown']);if(x.state==='present')baselineIdentity(x.identity);else check(x.identity===null);references(x.evidence);if(x.reason!==null)code(x.reason);if(x.state!=='present')code(x.reason);}
export function qualificationDeclaration(x){shape(x,['identity','intended_use','at','state','evidence','reason']);if(x.identity!==null)baselineIdentity(x.identity);label(x.intended_use);if(x.at!==null)time(x.at);one(x.state,['yes','no','unknown']);references(x.evidence);if(x.reason!==null)code(x.reason);if(x.identity===null||x.at===null||x.state==='unknown')code(x.reason);}
export function adoptionProjection(x){shape(x,['component','candidate_revision','candidate_digest','intended_use','decided_at','disposition']);label(x.component);label(x.candidate_revision);digest(x.candidate_digest);label(x.intended_use);time(x.decided_at);one(x.disposition,['proposed','accepted','rejected','deferred']);}
export function validateRecord(r){
 encode(r,{maxBytes:LIMITS.record});shape(r,['schema','kind','key','revision','payload','unknowns']);check(r.schema==='uwh.assurance.record.v1');one(r.kind,KINDS);shape(r.key,['namespace','id']);label(r.key.namespace);label(r.key.id);integer(r.revision);list(r.unknowns,u=>{shape(u,['field','reason']);label(u.field);code(u.reason);},32);unique(r.unknowns,u=>u.field);
 const used=new Set(), p=r.payload;
 const nullable=(value,path,fn)=>{if(value===null){check(r.unknowns.some(u=>u.field===path));used.add(path);}else fn(value);};
 const optRef=(value,kind)=>{if(value!==null)ref(value,kind);};
 const fields={
 promise:'work promiser promisee accountable_role direction commitment_kind behaviour conditions exclusions valid_from valid_until requirement_refs authority_refs capacity_assumptions dependencies criteria escalation predecessor',
 binding:'promise work assignment_digest source_artifact native_check marker recorded_response',
 'native-check':'source_artifact package_revision package_sha256 inspector checked_at result limitations',
 claim:'promise claimant made_at criterion_ids claimed_result evidence limitations',
 observation:'producer observer subject observed_at sequence meaning_class provenance coverage freshness_seconds value evidence derivation corrects limitations',
 assessment:'promise criterion_id assessor assessed_at method recorded_result evidence adequacy independence rationale limitations supersedes',
 host:'host_id runtime adapter contract_families filesystem_boundary network_boundary identity_basis provider_locality cancellation_limits intended_use capabilities baselines qualification_at invalidators evidence',
 'response-policy':'promise trigger decision_rule responder authority_refs enforcement_point bypass_assumptions response_seconds expected_measure correction recording_failure urgent_route',
 'adoption-decision':'component candidate_revision candidate_digest intended_use decision_role decided_at disposition evidence limits',
 'change-proposal':'target reason proposed_change affected_promises evidence review_role requalification recovery_plan'
 };shape(p,fields[r.kind].split(' '));
 switch(r.kind){
 case 'promise':
  work(p.work);for(const k of ['promiser','promisee','accountable_role'])nullable(p[k],k,label);one(p.direction,['provide','receive-use']);one(p.commitment_kind,['attempt','outcome']);text(p.behaviour);prose(p.conditions);prose(p.exclusions);nullable(p.valid_from,'valid_from',time);nullable(p.valid_until,'valid_until',time);if(p.valid_from&&p.valid_until)check(p.valid_from<=p.valid_until);references(p.requirement_refs);references(p.authority_refs);prose(p.capacity_assumptions);references(p.dependencies);list(p.criteria,criterion,8);check(p.criteria.length>=1);unique(p.criteria,c=>c.id);shape(p.escalation,['role','trigger','response_seconds']);nullable(p.escalation.role,'escalation.role',label);text(p.escalation.trigger);nullable(p.escalation.response_seconds,'escalation.response_seconds',integer);optRef(p.predecessor,'promise');break;
 case 'binding':ref(p.promise,'promise');work(p.work);digest(p.assignment_digest);artifactRef(p.source_artifact);ref(p.native_check,'native-check');text(p.marker);if(p.recorded_response!==null){shape(p.recorded_response,['actor','assignment_digest','at','event_index']);label(p.recorded_response.actor);digest(p.recorded_response.assignment_digest);time(p.recorded_response.at);integer(p.recorded_response.event_index,0);}break;
 case 'native-check':artifactRef(p.source_artifact);label(p.package_revision);digest(p.package_sha256);check(p.inspector==='inspectCoordination');time(p.checked_at);one(p.result,['consistent','invalid','unsupported']);codes(p.limitations);break;
 case 'claim':ref(p.promise,'promise');label(p.claimant);time(p.made_at);list(p.criterion_ids,label,8);unique(p.criterion_ids);one(p.claimed_result,RESULTS);references(p.evidence);codes(p.limitations);break;
 case 'observation':check(r.revision===1);shape(p.producer,['id','epoch','source_revision']);label(p.producer.id);label(p.producer.epoch);label(p.producer.source_revision);nullable(p.observer,'observer',label);subject(p.subject);nullable(p.observed_at,'observed_at',time);nullable(p.sequence,'sequence',integer);one(p.meaning_class,['required','declared','observed','inferred','proposed']);one(p.provenance,['synthetic','producer-declared','derived']);list(p.coverage);integer(p.freshness_seconds);check(p.value===null||['string','boolean','number'].includes(typeof p.value));if(typeof p.value==='string')text(p.value);if(typeof p.value==='number')integer(p.value,Number.MIN_SAFE_INTEGER);list(p.evidence,artifactRef);if(p.derivation!==null){shape(p.derivation,['inputs','method','limitations']);references(p.derivation.inputs);text(p.derivation.method);codes(p.derivation.limitations);}if(p.meaning_class==='inferred'||p.provenance==='derived')check(p.derivation!==null);optRef(p.corrects,'observation');codes(p.limitations);break;
 case 'assessment':ref(p.promise,'promise');label(p.criterion_id);nullable(p.assessor,'assessor',label);time(p.assessed_at);one(p.method,['fixture-comparison','assessor-declaration']);one(p.recorded_result,RESULTS);list(p.evidence,bindingEvidence);unique(p.evidence,e=>e.need_id);shape(p.adequacy,['reviewer','result','reason','evidence']);nullable(p.adequacy.reviewer,'adequacy.reviewer',label);one(p.adequacy.result,['adequate','inadequate','unknown']);code(p.adequacy.reason);references(p.adequacy.evidence);shape(p.independence,['assessor_shared','source_shared','oracle_shared','tools_shared','basis','limitations']);for(const k of ['assessor_shared','source_shared','oracle_shared','tools_shared'])nullable(p.independence[k],`independence.${k}`,bool);text(p.independence.basis);codes(p.independence.limitations);text(p.rationale);codes(p.limitations);optRef(p.supersedes,'assessment');break;
 case 'host':
  label(p.host_id);for(const k of ['runtime','adapter']){shape(p[k],['name','version']);label(p[k].name);label(p[k].version);}list(p.contract_families);for(const k of ['filesystem_boundary','network_boundary','identity_basis','provider_locality','cancellation_limits'])nullable(p[k],k,text);label(p.intended_use);
  list(p.capabilities,c=>{shape(c,['name','components','implemented','available','qualified','authorized']);label(c.name);list(c.components);unique(c.components);for(const k of ['implemented','available','qualified','authorized']){shape(c[k],['value','evidence','reason']);one(c[k].value,['yes','no','unknown']);references(c[k].evidence);if(c[k].reason!==null)code(c[k].reason);if(c[k].value==='unknown')code(c[k].reason);}});unique(p.capabilities,c=>c.name);
  list(p.baselines,b=>{shape(b,['component','installed','candidate','qualification','adoption']);label(b.component);baselineDeclaration(b.installed);baselineDeclaration(b.candidate);qualificationDeclaration(b.qualification);nullable(b.adoption,`baselines.${p.baselines.indexOf(b)}.adoption`,v=>ref(v,'adoption-decision'));});unique(p.baselines,b=>b.component);nullable(p.qualification_at,'qualification_at',time);list(p.invalidators);references(p.evidence);break;
 case 'response-policy':ref(p.promise,'promise');for(const k of ['trigger','decision_rule','enforcement_point','expected_measure','recording_failure','urgent_route'])text(p[k]);nullable(p.responder,'responder',label);references(p.authority_refs);prose(p.bypass_assumptions);nullable(p.response_seconds,'response_seconds',integer);if(p.correction!==null){const c=p.correction;shape(c,'targets admissible_starts environment_assumptions invariants permitted_corrections prerequisite_evidence progress_measure observation_seconds max_attempts max_elapsed_seconds resource_budget stop_rules recovery_role recovery_authority'.split(' '));for(const k of ['targets','admissible_starts','environment_assumptions','invariants','permitted_corrections','stop_rules'])prose(c[k]);references(c.prerequisite_evidence);text(c.progress_measure);for(const k of ['observation_seconds','max_attempts','max_elapsed_seconds'])integer(c[k]);shape(c.resource_budget,['unit','maximum']);label(c.resource_budget.unit);integer(c.resource_budget.maximum);label(c.recovery_role);references(c.recovery_authority);}break;
 case 'adoption-decision':for(const k of ['component','candidate_revision','intended_use','decision_role'])label(p[k]);digest(p.candidate_digest);time(p.decided_at);one(p.disposition,['proposed','accepted','rejected','deferred']);references(p.evidence);codes(p.limits);break;
 case 'change-proposal':ref(p.target);text(p.reason);text(p.proposed_change);list(p.affected_promises,x=>ref(x,'promise'));references(p.evidence);label(p.review_role);one(p.requalification,['required','not-required','unknown']);text(p.recovery_plan);break;
 }check(used.size===r.unknowns.length);return r;
}
export function recordRef(r){return {kind:r.kind,namespace:r.key.namespace,id:r.key.id,revision:r.revision,sha256:hashRecord(r),...(r.kind==='observation'?{producer_id:r.payload.producer.id,producer_epoch:r.payload.producer.epoch}:{})};}
export function validateCase(c){
 encode(c);shape(c,'schema case_id synthetic evaluation_at work records artifacts deliveries required_observations comparison limitations'.split(' '));check(c.schema==='uwh.assurance.case.v1'&&c.synthetic===true);check(/^AT-(?:0[1-9]|1[0-8])(?:\.[A-Za-z0-9_-]{1,64})?$/.test(c.case_id));time(c.evaluation_at);shape(c.work,['namespace','id']);label(c.work.namespace);label(c.work.id);list(c.records,validateRecord,64);check(c.records.filter(r=>r.kind==='observation').length<=16);check(c.records.filter(r=>r.kind==='assessment').length<=8);
 const revs=new Set();for(const r of c.records){if(['promise','binding'].includes(r.kind)){check(r.payload.work.id===c.work.id&&r.payload.work.namespace===c.work.namespace);revs.add(r.payload.work.assignment_revision);}}check(revs.size<=3);check(new Set(c.records.filter(r=>r.kind==='promise').map(logicalKey)).size<=3);
 list(c.artifacts,a=>{shape(a,['label','content_utf8','sha256','digest_scope']);artifactRef({label:a.label,sha256:a.sha256,digest_scope:a.digest_scope});check(typeof a.content_utf8==='string'&&Buffer.byteLength(a.content_utf8)<=LIMITS.artifact,'size');},4);unique(c.artifacts,a=>a.label);
 list(c.deliveries,d=>{shape(d,['observation','receiver','received_at','reason']);ref(d.observation,'observation');label(d.receiver);if(d.received_at===null)code(d.reason);else{time(d.received_at);check(d.reason===null);}},32);list(c.required_observations,x=>ref(x,'observation'));if(c.comparison!==null){shape(c.comparison,['left','right','claim']);Object.values(c.comparison).forEach(artifactRef);}codes(c.limitations);return c;
}
export const same=(a,b)=>encode(a)===encode(b);
export const PACKAGE_REVISION='f8195f6d7606edce9ccebaa334a10b8a5132c3d2';
export const PACKAGE_DIGEST='569bdf01ee3f36c20946e485d8c45a7a05d0e27e94ac776701153379cf860c86';
export function evaluateCase(c,{inputBytes=Buffer.from(encode(c))}={}){
 validateCase(c);check(same(parseStrict(inputBytes),c),'mismatch');
 const r={schema:'uwh.assurance.report.v1',case_id:c.case_id,synthetic:true,input_sha256:hashRaw(inputBytes),evaluation_at:c.evaluation_at,evaluator_revision:'uwh-assurance-pilot.v1',admission:'valid',record_findings:[],observation_context:[],binding_findings:[],criterion_results:[],dimensions:Object.fromEntries(DIMENSIONS.map(d=>[d,[]])),host_findings:[],baseline_findings:[],response_findings:[],change_findings:[],coverage:{required:c.required_observations,present:[],missing:c.required_observations,conflicting:[],terminal_complete:'unknown'},limitations:['synthetic-only','producer-declared','fidelity-unqualified'],execution_authorized:false,human_acceptance:'not_established'};
 for(const a of c.artifacts)if(hashRaw(a.content_utf8)!==a.sha256)r.record_findings.push({record:null,code:'digest-mismatch'});
 const index=evidenceIndex(c,r);
 const projected=new Set();
 for(const record of c.records){
  const identity=recordRef(record),key=encode(identity);if(projected.has(key)){r.record_findings.push({record:identity,code:'duplicate'});continue;}projected.add(key);
  if(record.kind==='promise')for(const criterion of record.payload.criteria){const finding=assessCriterion(c,index,record,criterion);r.criterion_results.push(finding);r.dimensions[criterion.dimension].push({promise:finding.promise,criterion_id:criterion.id});}
  if(record.kind==='host')assessHost(c,index,record,r);
  if(record.kind==='response-policy')r.response_findings.push(assessResponse(c,index,record));
  if(record.kind==='change-proposal')r.change_findings.push(assessChange(c,index,record));
  if(record.kind==='binding')r.binding_findings.push(projectBinding(c,record));
  else if(!['promise','native-check','observation','assessment','claim','host','adoption-decision','response-policy','change-proposal'].includes(record.kind))r.record_findings.push({record:recordRef(record),code:'not-implemented'});
 }
 for(const d of DIMENSIONS)if(!r.dimensions[d].length)r.record_findings.push({record:null,code:'missing-dimension'});
 return r;
}

const ASSIGNMENT_KEYS='work_id revision recipient assigner reviewer outcome dispatch_kind engineering_purpose scope acceptance_evidence authority created_at'.split(' ');
const nativeHash=x=>hashRaw(JSON.stringify(x));
const logicalKey=r=>JSON.stringify([r.kind,r.key.namespace,r.key.id,r.revision,...(r.kind==='observation'?[r.payload.producer.id,r.payload.producer.epoch]:[])]);
function resolve(c,wanted){const candidates=c.records.filter(r=>r.kind===wanted.kind&&r.key.namespace===wanted.namespace&&r.key.id===wanted.id&&r.revision===wanted.revision&&(r.kind!=='observation'||r.payload.producer.id===wanted.producer_id&&r.payload.producer.epoch===wanted.producer_epoch));if(new Set(candidates.map(hashRecord)).size!==1)return null;return candidates.find(r=>same(recordRef(r),wanted))??null;}
function inside(value,start,end){if(!value||!start||!end)return 'unknown';return value>=start&&value<end?'within':'outside';}
export function projectBinding(c,b){
 const out={binding:recordRef(b),content_binding:'unsupported',historical_adoption:'unknown',is_current_assignment:false,current_disposition:'unknown',current_acceptance:null,work_state:'unknown',review_state:'unknown',validity:'unknown',window_at_acceptance:'unknown',window_at_evaluation:'unknown',concerns:[],native_validation_basis:'producer-declared'};
 try{
  // Exact bytes cannot select one candidate out of a disputed binding identity.
  check(new Set(c.records.filter(r=>logicalKey(r)===logicalKey(b)).map(hashRecord)).size<=1,'mismatch');
  const p=resolve(c,b.payload.promise);if(!p){out.content_binding='unbound';return out;}
  const artifact=c.artifacts.find(a=>a.label===b.payload.source_artifact.label);
  if(!artifact){out.content_binding='unbound';return out;}
  check(artifact.sha256===b.payload.source_artifact.sha256&&hashRaw(artifact.content_utf8)===artifact.sha256,'mismatch');
  const item=parseStrict(Buffer.from(artifact.content_utf8),{maxBytes:LIMITS.artifact});check(JSON.stringify(item)===artifact.content_utf8,'mismatch');
  check(item.schema_version==='attended-coordination.v1'&&Array.isArray(item.predecessors)&&item.predecessors.length===0,'unsupported');
  const packet=item.packet,w=packet?.work_contract,assignments=w?.assignments;
  check(Array.isArray(assignments)&&assignments.length>=1&&assignments.length<=3&&Array.isArray(item.revisions)&&item.revisions.length===assignments.length-1,'unsupported');
  check(Array.isArray(w.events),'unsupported');
  for(let i=0;i<assignments.length;i++){
   const a=assignments[i],context=i===assignments.length-1?item:item.revisions[i];
   check(a.revision===i+1&&a.work_id===packet.task_id&&a.recipient===assignments[0].recipient,'mismatch');
   digest(a.digest);check(nativeHash(ASSIGNMENT_KEYS.map(k=>[k,a[k]]))===a.digest,'mismatch');
   check(context?.intake&&context?.review&&a.recipient===context.intake.assignee?.id,'unsupported');
   const scope=parseStrict(Buffer.from(a.scope),{maxBytes:4096});check(scope.kind==='attended-coordination-v2'&&scope.predecessor_sha256===null,'unsupported');
   check(scope.intake_sha256===nativeHash(context.intake),'mismatch');
   const {review_sha256,...reviewBody}=context.review;check(nativeHash(reviewBody)===review_sha256&&scope.review_sha256===review_sha256&&context.review.intake_sha256===scope.intake_sha256,'mismatch');
   const workspace=i===assignments.length-1?packet.workspace:context.workspace;check(workspace&&scope.workspace_sha256===nativeHash(['root','identity','revision','status_digest'].map(k=>workspace[k])),'mismatch');
   const checks=context.intake.acceptance?.checks;check(Array.isArray(checks)&&checks.length>=1&&checks.length<=32,'unsupported');
   check(checks.every(x=>typeof x==='string'&&x.trim().length>0&&x.length<=2048)&&JSON.stringify(checks).length<=4096,'unsupported');
   check(a.acceptance_evidence===JSON.stringify(checks),'mismatch');
   time(context.review.assessment?.reviewedAt);time(context.review.assessment?.expiresAt);
  }
  const i=b.payload.work.assignment_revision-1,a=assignments[i],context=i===assignments.length-1?item:item.revisions[i];check(a,'mismatch');
  check(same(b.payload.work,p.payload.work)&&a.work_id===p.payload.work.id&&a.digest===b.payload.assignment_digest&&a.recipient===p.payload.promiser,'mismatch');
  check(p.payload.accountable_role!==null&&p.payload.promisee!==null,'unsupported');
  const markers=context.intake.acceptance.checks.filter(x=>x.startsWith('uwh.promise-binding'));
  if(markers.length===0){out.content_binding='unbound';return out;}
  check(markers.length===1,'mismatch');const marker=markers[0];const m=/^uwh\.promise-binding\.v1:([A-Za-z0-9][A-Za-z0-9._-]{0,63}):([A-Za-z0-9][A-Za-z0-9._-]{0,63}):([1-9][0-9]*):([a-f0-9]{64})$/.exec(marker);
  check(m&&Number.isSafeInteger(Number(m[3])),'mismatch');
  check(marker===b.payload.marker&&m[1]===p.key.namespace&&m[2]===p.key.id&&Number(m[3])===p.revision&&m[4]===hashRecord(p),'mismatch');
  check(context.intake.acceptance.checks.some(x=>!x.startsWith('uwh.promise-binding')&&x.trim()),'unsupported');
  if(i>0){check(p.payload.predecessor,'unsupported');const previous=resolve(c,p.payload.predecessor);check(previous&&previous.payload.work.assignment_revision===i&&previous.payload.work.id===p.payload.work.id,'unsupported');const priorContext=item.revisions[i-1];check(priorContext.intake.acceptance.checks.includes(`uwh.promise-binding.v1:${previous.key.namespace}:${previous.key.id}:${previous.revision}:${hashRecord(previous)}`),'mismatch');}
  out.content_binding='matched';out.is_current_assignment=i===assignments.length-1;
  for(const [key,value] of [['current_disposition',w.disposition],['work_state',packet.status],['review_state',w.review?.status]]){label(value);out[key]=value;}
  // A null current acceptance is meaningful (e.g. withdrawn or reoffered).
  // It must not be confused with an absent projection or old accepted events.
  check(Object.hasOwn(w,'acceptance'),'unsupported');
  if(w.acceptance!==null){
   shape(w.acceptance,['by','assignment_digest','at']);label(w.acceptance.by);digest(w.acceptance.assignment_digest);time(w.acceptance.at);
   const current=assignments.at(-1);
   check(w.acceptance.by===current.recipient&&w.acceptance.assignment_digest===current.digest,'mismatch');
   out.current_acceptance={...w.acceptance};
  }
  const concerns=packet.clarifications??[];check(Array.isArray(concerns)&&concerns.length<=32,'unsupported');
  out.concerns=concerns.map(z=>{label(z.id);label(z.status);digest(z.assignment_digest);label(z.base_revision);check(z.work_id===packet.task_id&&assignments.some(a=>a.digest===z.assignment_digest),'mismatch');return {id:z.id,opening_assignment_digest:z.assignment_digest,status:z.status,base_revision:z.base_revision};});
  const start=context.review.assessment.reviewedAt,end=context.review.assessment.expiresAt;
  out.window_at_evaluation=inside(c.evaluation_at,start,end);
  out.validity=!out.is_current_assignment?'superseded':w.disposition==='withdrawn'?'withdrawn':!p.payload.valid_from||!p.payload.valid_until?'unknown':c.evaluation_at<p.payload.valid_from?'not-yet-valid':c.evaluation_at>=p.payload.valid_until?'expired':'within-window';
  const events=w.events.map((event,index)=>({event,index})).filter(({event})=>event.kind==='accepted'&&event.assignment_digest===a.digest);
  for(const {event} of events){label(event.by);time(event.at);}
  const receipt=resolve(c,b.payload.native_check);
  const receiptValid=receipt&&receipt.payload.result==='consistent'&&receipt.payload.package_revision===PACKAGE_REVISION&&receipt.payload.package_sha256===PACKAGE_DIGEST&&same(receipt.payload.source_artifact,b.payload.source_artifact);
  if(!receiptValid)return out;
  if(!events.length){check(b.payload.recorded_response===null,'mismatch');out.historical_adoption='not-recorded';return out;}
  const supplied=b.payload.recorded_response;
  const match=supplied&&events.find(({event,index})=>same(supplied,{actor:event.by,assignment_digest:a.digest,at:event.at,event_index:index}));
  check(match&&match.event.by===a.recipient,'mismatch');
  out.window_at_acceptance=inside(match.event.at,start,end);
  // Supplied future events are not removed to fabricate an earlier snapshot.
  const future=w.events.some(e=>typeof e.at!=='string'||!Number.isFinite(Date.parse(e.at))||e.at>c.evaluation_at);
  if(!future&&events.every(({event})=>event.by===a.recipient&&inside(event.at,start,end)==='within')&&inside(match.event.at,p.payload.valid_from,p.payload.valid_until)==='within')out.historical_adoption='synthetic-recorded';
  return out;
 }catch(error){if(!(error instanceof AssuranceError)&&!(error instanceof TypeError))throw error;out.content_binding=error.code==='mismatch'?'mismatch':'unsupported';out.historical_adoption='unknown';return out;}
}

// US2 uses only the already admitted bundle. References are keys, never I/O.
const refKey = reference => encode(reference);
const distinct = values => [...new Set(values)];
function evidenceIndex(c, report) {
 const nodes = new Map(), groups = new Map();
 for (const record of c.records) {
  const reference = recordRef(record), key = refKey(reference);
  if (nodes.has(key)) continue;
  const node = {record, reference, key, defects: new Set()};
  nodes.set(key, node);
  const logical = logicalKey(record);
  if (!groups.has(logical)) groups.set(logical, []);
  groups.get(logical).push(node);
 }
 const mark = (items, defect) => items.forEach(n => n.defects.add(defect));
 for (const group of groups.values()) if (group.length > 1) {
  mark(group, 'content-conflict');
  for(const n of group)if(['binding','claim'].includes(n.record.kind))report.record_findings.push({record:n.reference,code:'content-conflict'});
 }
 const observations = [...nodes.values()].filter(n => n.record.kind === 'observation');
 const sequences = new Map(), epochs = new Map(), subjects = new Map();
 const add = (map, key, node) => {if (!map.has(key)) map.set(key, []); map.get(key).push(node);};
 for (const n of observations) {
  const p = n.record.payload, ns = n.record.key.namespace;
  add(epochs, JSON.stringify([ns,p.producer.id,p.producer.epoch]), n);
  if (p.sequence !== null) add(sequences, JSON.stringify([ns,p.producer.id,p.producer.epoch,p.sequence]), n);
  add(subjects, encode([p.subject,p.meaning_class]), n);
  if (p.value === null || p.observer === null) n.defects.add('unknown');
  if (p.limitations.includes('inaccessible')) n.defects.add('inaccessible');
  const receipts = c.deliveries.flatMap((d, delivery_index) => same(d.observation,n.reference) ? [{delivery_index,receiver:d.receiver,received_at:d.received_at,reason:d.reason}] : []);
  report.observation_context.push({observation:n.reference,subject:p.subject,source_revision:p.producer.source_revision,
   sequence:p.sequence,sequence_reason:p.sequence===null?n.record.unknowns.find(u=>u.field==='sequence').reason:null,
   meaning_class:p.meaning_class,provenance:p.provenance,coverage:p.coverage,corrects:p.corrects,
   derivation:p.derivation===null?null:{inputs:p.derivation.inputs,method_present:!!p.derivation.method.trim(),limitations:p.derivation.limitations},
   observed_at:p.observed_at,observed_at_reason:p.observed_at===null?n.record.unknowns.find(u=>u.field==='observed_at').reason:null,
   freshness_seconds:p.freshness_seconds,receipts});
 }
 for (const group of sequences.values()) if (new Set(group.map(n=>logicalKey(n.record))).size>1) mark(group,'sequence-conflict');
 for (const group of epochs.values()) if (new Set(group.map(n=>n.record.payload.producer.source_revision)).size>1) mark(group,'epoch-conflict');
 for (const group of subjects.values()) {
  const known=group.filter(n=>n.record.payload.value!==null);
  if (new Set(known.map(n=>encode(n.record.payload.value))).size>1) mark(known,'semantic-conflict');
 }
 const find = reference => nodes.get(refKey(reference)) ?? null;
 const artifact = reference => {
  const a=c.artifacts.find(a=>a.label===reference.label);
  if (!a) return {artifact:null,defects:['inaccessible']};
  if (a.sha256!==reference.sha256||hashRaw(a.content_utf8)!==reference.sha256) return {artifact:a,defects:['digest-mismatch']};
  return {artifact:a,defects:[]};
 };
 const context = n => report.observation_context.find(o=>same(o.observation,n.reference));
 function freshness(n, seconds) {
  if (!n) return {selected_delivery_index:null,observation_seconds:null,effective_seconds:null,status:'missing',defects:['missing']};
  const o=context(n), p=n.record.payload, threshold=Math.min(seconds,p.freshness_seconds);
  const known=o.receipts.filter(d=>d.received_at!==null).sort((a,b)=>a.received_at.localeCompare(b.received_at)||a.delivery_index-b.delivery_index);
  const result={selected_delivery_index:known[0]?.delivery_index??null,observation_seconds:p.freshness_seconds,effective_seconds:threshold,status:'fresh',defects:[]};
  if (!o.receipts.length) {result.status='missing';result.defects=['missing-receipt'];return result;}
  if (p.observed_at===null||p.observed_at>c.evaluation_at||o.receipts.some(d=>d.received_at===null||d.received_at>c.evaluation_at||d.received_at<p.observed_at)) {
   result.status='clock-uncertain';result.defects=['clock-uncertain'];return result;
  }
  if ((Date.parse(c.evaluation_at)-Date.parse(p.observed_at))/1000>threshold||(Date.parse(c.evaluation_at)-Date.parse(known[0].received_at))/1000>threshold) {result.status='stale';result.defects=['stale'];}
  return result;
 }
 // Historical correction evidence need not be fresh, but every retained link
 // must still resolve without conflicts or invalid relationships. Walk both
 // kinds of edge so a correction cannot hide a derived predecessor's defects.
 const relationshipCache=new Map();
 function relationships(root) {
  if(relationshipCache.has(root.key))return relationshipCache.get(root.key);
  const defects=new Set(),seen=new Set(),active=new Set();
  function visit(n) {
   if(!n){defects.add('missing');return;}
   if(active.has(n.key)){defects.add('invalid-evidence');return;}
   if(seen.has(n.key))return;
   seen.add(n.key);active.add(n.key);
   for(const defect of n.defects)if(defect.endsWith('conflict'))defects.add(defect);
   if(n.record.kind==='observation'){
    const p=n.record.payload;
    if(p.corrects!==null){
     const original=find(p.corrects);
     if(original&&!same(original.record.payload.subject,p.subject))defects.add('invalid-evidence');
     visit(original);
    }
    if(p.derivation!==null){
     if(!p.derivation.inputs.length||!p.derivation.method.trim())defects.add('invalid-evidence');
     for(const input of p.derivation.inputs)visit(find(input));
    }
   }
   active.delete(n.key);
  }
  visit(root);const result=[...defects];relationshipCache.set(root.key,result);return result;
 }
 const dependencyCache=new Map();
 function dependencies(n, seconds, visited=new Set()) {
  if (!n) return ['missing'];
  if (visited.has(n.key)) return ['invalid-evidence'];
  const cacheKey=n.key+':'+seconds;
  if(dependencyCache.has(cacheKey))return dependencyCache.get(cacheKey);
  const seen=new Set(visited);seen.add(n.key);
  const defects=[...n.defects];
  if (n.record.kind!=='observation') return defects;
  const p=n.record.payload;
  defects.push(...freshness(n,seconds).defects);
  for (const evidence of p.evidence) defects.push(...artifact(evidence).defects);
  defects.push(...relationships(n));
  if (p.derivation!==null) {
   if (!p.derivation.inputs.length||!p.derivation.method.trim()) defects.push('invalid-evidence');
   for(const input of p.derivation.inputs) defects.push(...dependencies(find(input),seconds,seen));
  }
  const result=distinct(defects);dependencyCache.set(cacheKey,result);return result;
 }
 for(const n of observations){
  for(const defect of dependencies(n,n.record.payload.freshness_seconds)) report.record_findings.push({record:n.reference,code:defect});
  if(n.record.payload.corrects) report.record_findings.push({record:n.reference,code:'correction-linked'});
  if(n.record.payload.sequence===null) report.record_findings.push({record:n.reference,code:'sequence-unknown'});
 }
 const required=[...new Map(c.required_observations.map(r=>[refKey(r),r])).values()];
 report.coverage={required,present:[],missing:[],conflicting:[],terminal_complete:'unknown'};
 let incomplete=false;
 for(const r of required){const n=find(r);if(!n){report.coverage.missing.push(r);incomplete=true;continue;}report.coverage.present.push(r);const defects=dependencies(n,n.record.payload.freshness_seconds);if(defects.some(d=>d.endsWith('conflict')))report.coverage.conflicting.push(r);if(defects.length)incomplete=true;}
 if(required.length)report.coverage.terminal_complete=incomplete?'incomplete':'claimed-complete';
 return {nodes,observations,find,artifact,freshness,dependencies};
}

function selectAssessment(index,promise,criterion){
 const candidates=[...index.nodes.values()].filter(n=>n.record.kind==='assessment'&&same(n.record.payload.promise,recordRef(promise))&&n.record.payload.criterion_id===criterion.id);
 const history=candidates.map(n=>({assessment:n.reference,recorded_result:n.record.payload.recorded_result,assessed_at:n.record.payload.assessed_at,assessor:n.record.payload.assessor,method:n.record.payload.method,supersedes:n.record.payload.supersedes}));
 if(!candidates.length)return {selected:null,history,defects:['missing-assessment']};
 const superseded=new Map();let invalid=candidates.some(n=>n.defects.size>0);
 for(const n of candidates){const previous=n.record.payload.supersedes;if(!previous)continue;const target=candidates.find(other=>same(other.reference,previous));if(!target||target.key===n.key){invalid=true;continue;}superseded.set(target.key,(superseded.get(target.key)??0)+1);if(superseded.get(target.key)>1)invalid=true;}
 const terminal=candidates.filter(n=>!superseded.has(n.key));
 if(terminal.length!==1)invalid=true;
 const visited=new Set();let current=terminal[0];
 while(current){if(visited.has(current.key)){invalid=true;break;}visited.add(current.key);const previous=current.record.payload.supersedes;current=previous?candidates.find(n=>same(n.reference,previous)):null;}
 if(visited.size!==candidates.length)invalid=true;
 return {selected:invalid?null:terminal[0],history,defects:invalid?['assessment-conflict']:[]};
}

function compareFacts(c,index,bindings){
 try {
  if(c.comparison===null)return {result:'indeterminate',defects:['missing-evidence']};
  const values={};
  for(const name of ['left','right','claim']){
   const reference=c.comparison[name];
   if(!bindings.some(b=>b.artifact!==null&&same(b.artifact,reference)))return {result:'indeterminate',defects:['missing-evidence']};
   const source=index.artifact(reference);if(source.defects.length)return {result:'indeterminate',defects:source.defects};
   values[name]=parseStrict(Buffer.from(source.artifact.content_utf8),{maxBytes:LIMITS.artifact});
  }
  for(const name of ['left','right']){shape(values[name],['facts']);const facts=values[name].facts;check(facts&&typeof facts==='object'&&!Array.isArray(facts));check(Object.keys(facts).length<=32);for(const [key,value] of Object.entries(facts)){label(key);if(typeof value==='string')text(value);else if(typeof value==='boolean')bool(value);else integer(value,Number.MIN_SAFE_INTEGER);}}
  shape(values.claim,['differences']);list(values.claim.differences,label,64);unique(values.claim.differences);
  const left=values.left.facts,right=values.right.facts;
  const expected=distinct([...Object.keys(left),...Object.keys(right)]).filter(key=>!Object.hasOwn(left,key)||!Object.hasOwn(right,key)||left[key]!==right[key]).sort();
  return {result:same(expected,[...values.claim.differences].sort())?'supported':'contradicted',defects:[]};
 }catch(error){if(!(error instanceof AssuranceError))throw error;return {result:'indeterminate',defects:['invalid-evidence']};}
}

function assessCriterion(c,index,promise,criterion){
 const selection=selectAssessment(index,promise,criterion), selected=selection.selected, a=selected?.record.payload;
 const result={promise:recordRef(promise),criterion_id:criterion.id,dimension:criterion.dimension,assessment:selected?.reference??null,assessment_history:selection.history,
  recorded_result:a?.recorded_result??null,effective_result:'indeterminate',basis:criterion.method,evidence:a?.evidence??[],dependencies:promise.payload.dependencies,dependency_checks:[],freshness_checks:[],adequacy:a?.adequacy??null,independence_required:criterion.independence_required,
  independence:a?{assessor_shared:a.independence.assessor_shared,source_shared:a.independence.source_shared,oracle_shared:a.independence.oracle_shared,tools_shared:a.independence.tools_shared,basis_present:!!a.independence.basis.trim(),limitations:a.independence.limitations}:null,
  defects:[...selection.defects],assessor:a?.assessor??null,limitations:['synthetic-only','producer-declared']};
 const promiseNode=index.find(result.promise);if(promiseNode)result.defects.push(...promiseNode.defects);
 for(const dependency of promise.payload.dependencies){
  const n=index.find(dependency),defects=[...index.dependencies(n,criterion.freshness_seconds)];
  const declared=n?.record.kind==='observation'&&typeof n.record.payload.value==='boolean'?n.record.payload.value:null;
  if(n&&n.record.kind!=='observation')defects.push('unsupported');
  if(declared!==true)defects.push('inadequate');
  const uniqueDefects=distinct(defects);result.dependency_checks.push({dependency,declared_value:declared,freshness_seconds:criterion.freshness_seconds,effective:uniqueDefects.length?'unresolved':'usable',defects:uniqueDefects});result.defects.push(...uniqueDefects);
 }
 if(a){
  if(a.method!==criterion.method)result.defects.push('mismatch');
  if(a.assessor===null||a.adequacy.reviewer===null)result.defects.push('missing-assessment');
  if(a.assessed_at>c.evaluation_at)result.defects.push('clock-uncertain');
  if(a.adequacy.result!=='adequate')result.defects.push('inadequate');
  if(!criterion.required_evidence.length||!a.evidence.length||!a.adequacy.evidence.length)result.defects.push('missing-evidence');
  for(const reference of a.adequacy.evidence)result.defects.push(...index.dependencies(index.find(reference),criterion.freshness_seconds));
  if(criterion.independence_required&&(!a.independence.basis.trim()||['assessor_shared','source_shared','oracle_shared','tools_shared'].some(k=>a.independence[k]!==false)))result.defects.push('independence-unestablished');
  if(a.recorded_result==='not-applicable'&&!a.rationale.trim())result.defects.push('inadequate');
  if(a.evidence.some(b=>!criterion.required_evidence.some(n=>n.id===b.need_id)))result.defects.push('selector-mismatch');
 }
 for(const need of criterion.required_evidence){
  const binding=a?.evidence.find(b=>b.need_id===need.id), n=binding?index.find(binding.observation):null;
  const freshness=index.freshness(n,criterion.freshness_seconds);
  result.freshness_checks.push({need_id:need.id,observation:binding?.observation??null,criterion_seconds:criterion.freshness_seconds,...freshness});
  result.defects.push(...freshness.defects);
  if(!n)continue;
  const p=n.record.payload;
  if(!same(p.subject,need.subject)||n.record.key.namespace!==need.source_namespace||p.meaning_class!==need.meaning_class)result.defects.push('selector-mismatch');
  result.defects.push(...index.dependencies(n,criterion.freshness_seconds));
  if(a&&p.observed_at!==null&&p.observed_at>a.assessed_at)result.defects.push('clock-uncertain');
  if(binding.artifact!==null){if(!p.evidence.some(e=>same(e,binding.artifact)))result.defects.push('selector-mismatch');result.defects.push(...index.artifact(binding.artifact).defects);}
 }
 result.defects=distinct(result.defects);
 if(!result.defects.length&&a){
  if(a.recorded_result==='not-applicable')result.effective_result='not-applicable';
  else if(criterion.method==='fixture-comparison'){const compared=compareFacts(c,index,a.evidence);result.effective_result=compared.result;result.defects.push(...compared.defects);}
  else result.effective_result=a.recorded_result;
 }
 return result;
}

// US3 resolves only supplied declarations. These associations never probe a host.
export const HOST_STATES=['implemented','available','qualified','authorized'];
export const HOST_BOUNDARIES=['filesystem_boundary','network_boundary','identity_basis','provider_locality','cancellation_limits'];
export const CHANGE_CAUSES=['package','provider','permission','data-class','intended-use'];
export function capabilityDeclaration(s){shape(s,['value','evidence','reason']);one(s.value,['yes','no','unknown']);references(s.evidence);if(s.reason!==null)code(s.reason);if(s.value==='unknown')code(s.reason);}
function assessHost(c,index,host,report){
 const p=host.payload, hostRef=recordRef(host), hostDefects=[...index.find(hostRef).defects], components=p.baselines.map(b=>b.component);
 const belongs=(n,allowed)=>n.record.kind==='observation'&&n.record.key.namespace===host.key.namespace&&n.record.payload.subject.namespace===p.host_id&&n.record.payload.subject.revision===host.revision&&allowed.includes(n.record.payload.subject.id);
 function evidence(references,allowed,at=null,allowChange=false){
  const defects=[];if(!references.length)defects.push('missing-evidence');
  for(const reference of references){const n=index.find(reference);if(!n){defects.push('missing');continue;}if(!belongs(n,allowed)){defects.push('scope-mismatch');continue;}if(!allowChange&&n.record.payload.coverage.some(x=>x.startsWith('change:')))defects.push('invalid-evidence');defects.push(...index.dependencies(n,n.record.payload.freshness_seconds));if(at!==null&&n.record.payload.observed_at!==null&&n.record.payload.observed_at>at)defects.push('clock-uncertain');}
  return distinct(defects);
 }
 const changes=[],contextEvidence=[];
 for(const reference of p.evidence){
  const n=index.find(reference),o=n?.record.kind==='observation'?n.record.payload:null;
  const tokens=o?.coverage.filter(x=>x.startsWith('change:'))??[];
  if(reference.kind!=='observation'||(n&&!tokens.length)){contextEvidence.push(reference);continue;}
  const defects=[];let targets=components,causes=['unknown'];
  if(!n)defects.push('missing');
  else {
   defects.push(...evidence([reference],[p.host_id,...components],null,true));
   if(belongs(n,[p.host_id,...components]))targets=o.subject.id===p.host_id?components:[o.subject.id];else defects.push('scope-mismatch');
   causes=distinct(tokens.map(t=>t.slice(7)));if(!causes.length||causes.some(x=>!CHANGE_CAUSES.includes(x))){causes=['unknown'];defects.push('unsupported');}
   if(o.meaning_class!=='observed'||o.value!==true)defects.push('invalid-evidence');
  }
  // Ambiguous occurrence scope/cause cannot be silently restricted or ignored.
  if(defects.includes('scope-mismatch')||defects.includes('invalid-evidence')||defects.some(d=>d.endsWith('conflict'))||causes.includes('unknown')){targets=components;causes=['unknown'];}
  changes.push({observation:reference,components:targets,causes,defects:distinct(defects)});
 }
 const context={host_id:p.host_id,runtime:p.runtime,adapter:p.adapter,contract_families:p.contract_families,intended_use:p.intended_use,qualification_at:p.qualification_at,invalidators:p.invalidators,evidence:p.evidence,boundary_present:Object.fromEntries(HOST_BOUNDARIES.map(k=>[k,typeof p[k]==='string'&&!!p[k].trim()])),changes};
 const contextDefects=[...hostDefects,...evidence(contextEvidence,[p.host_id],p.qualification_at)];
 if(HOST_BOUNDARIES.some(k=>!context.boundary_present[k])||!p.contract_families.length)contextDefects.push('missing-qualification');
 if(p.qualification_at===null)contextDefects.push('missing-qualification');else if(p.qualification_at>c.evaluation_at)contextDefects.push('clock-uncertain');
 const affected=component=>changes.filter(x=>x.components.includes(component));
 const baselineRows=p.baselines.map(b=>{
  const row={host:hostRef,host_id:p.host_id,intended_use:p.intended_use,component:b.component,basis:'producer-declared',defects:[]};
  for(const key of ['installed','candidate']){const d=b[key],defects=distinct([...hostDefects,...evidence(d.evidence,[b.component]),...(d.state==='unknown'?['unknown']:[])]);row[key]={declared:d,effective_state:defects.length?'unknown':d.state,defects};}
  const q=b.qualification,qd=[...hostDefects,...evidence(q.evidence,[b.component],q.at)];
  if(q.state==='unknown'||q.identity===null||q.at===null)qd.push('missing-qualification');
  if(q.at!==null&&q.at>c.evaluation_at)qd.push('clock-uncertain');
  if(q.intended_use!==p.intended_use)qd.push('scope-mismatch');
  if(q.identity!==null&&!['installed','candidate'].some(k=>row[k].effective_state==='present'&&same(q.identity,b[k].identity)))qd.push('changed-baseline');
  if(affected(b.component).length)qd.push('changed-baseline','requalification-required',...affected(b.component).flatMap(x=>x.defects));
  row.qualification={declared:q,effective_state:qd.length?'unknown':q.state,defects:distinct(qd)};
  const node=b.adoption?index.find(b.adoption):null,decision=node?.record.payload,ad=[...hostDefects];
  let projection=null;
  if(!node)ad.push('missing');
  else {
   ad.push(...node.defects,...evidence(decision.evidence,[b.component],decision.decided_at));
   projection=Object.fromEntries(['component','candidate_revision','candidate_digest','intended_use','decided_at','disposition'].map(k=>[k,decision[k]]));
   if(row.candidate.effective_state!=='present')ad.push('changed-baseline');
   if(decision.component!==b.component||decision.candidate_revision!==b.candidate.identity?.revision||decision.candidate_digest!==b.candidate.identity?.sha256||decision.intended_use!==p.intended_use)ad.push('scope-mismatch');
   if(decision.decided_at>c.evaluation_at)ad.push('clock-uncertain');
  }
  row.adoption={decision:b.adoption,declared:projection,evidence:decision?.evidence??[],effective_disposition:ad.length?'unknown':decision.disposition,defects:distinct(ad)};
  row.defects=distinct(['installed','candidate','qualification','adoption'].flatMap(k=>row[k].defects));return row;
 });
 report.baseline_findings.push(...baselineRows);
 for(const capability of p.capabilities){
  const row={host:hostRef,capability:capability.name,components:capability.components,declared:Object.fromEntries(HOST_STATES.map(k=>[k,capability[k]])),context,basis:'producer-declared',state_defects:{},defects:[]};
  const dependencies=capability.components.map(name=>baselineRows.find(b=>b.component===name));
  const associationDefects=!dependencies.length||dependencies.some(b=>!b)?['missing-qualification']:[];
  const relevant=changes.filter(change=>change.components.some(name=>capability.components.includes(name))||associationDefects.length);
  for(const key of HOST_STATES){
   const declared=capability[key],defects=[...hostDefects,...evidence(declared.evidence,[p.host_id,...capability.components])];
   if(declared.value==='unknown')defects.push('unknown');
   if(key==='available'&&declared.value==='yes'){defects.push(...associationDefects);if(dependencies.some(b=>b&&b.installed.effective_state!=='present'))defects.push('absent');}
   if(key==='qualified'){
    if(relevant.length)defects.push('changed-baseline','requalification-required',...relevant.flatMap(x=>x.defects));
    if(declared.value==='yes'){
     defects.push(...contextDefects,...associationDefects);
     for(const b of dependencies){if(!b)continue;if(b.installed.effective_state!=='present'||b.qualification.effective_state!=='yes')defects.push('missing-qualification');if(!same(b.qualification.declared.identity,b.installed.declared.identity))defects.push('changed-baseline');if(p.qualification_at&&b.qualification.declared.at&&b.qualification.declared.at>p.qualification_at)defects.push('clock-uncertain');}
    }
   }
   if(key==='authorized'&&declared.value==='yes'){
    if(!context.boundary_present.identity_basis)defects.push('missing-authority');
    if(relevant.some(x=>x.causes.some(cause=>['permission','intended-use','unknown'].includes(cause))))defects.push('changed-baseline','missing-authority');
   }
   row[key]=defects.length?'unknown':declared.value;row.state_defects[key]=distinct(defects);row.defects.push(...defects);
  }
  row.defects=distinct(row.defects);report.host_findings.push(row);
 }
}

// US4 is a paper-review projection. No response or correction is executed.
export const TRACE_OUTCOMES=['target-reached','stable-but-wrong','oscillation','regression','no-progress','blocked','exhausted','unknown-effect','out-of-envelope'];
export const TRACE_STOPS=['target-reached','no-progress','oscillation','regression','applicability-failure','budget-exhausted','unknown-effect'];
export const CORRECTION_STOPS=TRACE_STOPS.filter(x=>x!=='target-reached');
export const RESPONSE_SLOTS=['response-authority','capacity','recording','urgent-authority','applicability','paper-trace','recovery-authority'];
export const RECORDING_STATES=['available','optional-failed','required-failed'];
export function traceScenario(s){
 shape(s,['id','assessor','assessed_at','outcome','applicable','attempts','elapsed_seconds','resource_used','resource_unit','stop','recovery']);label(s.id);label(s.assessor);time(s.assessed_at);one(s.outcome,TRACE_OUTCOMES);if(s.applicable!==null)bool(s.applicable);list(s.attempts,a=>{shape(a,['id','effect']);label(a.id);one(a.effect,['known','unknown']);});unique(s.attempts,a=>a.id);integer(s.elapsed_seconds,0);integer(s.resource_used,0);label(s.resource_unit);one(s.stop,TRACE_STOPS);one(s.recovery,['none','review','reconcile']);
}
function proposalSlot(index,owner,references,slot,values,seconds){
 const candidates=distinct(references.map(refKey)).map(key=>index.nodes.get(key)).filter(n=>n?.record.kind==='observation'&&n.record.payload.subject.id===slot);
 const row={slot,reference:null,observer:null,value:null,artifacts:[],freshness:null,defects:[]};
 if(candidates.length!==1){row.defects.push(candidates.length?'assessment-conflict':'missing-evidence');return row;}
 const n=candidates[0],o=n.record.payload;row.reference=n.reference;row.observer=o.observer;row.artifacts=o.evidence;row.freshness={limit_seconds:seconds??o.freshness_seconds,...index.freshness(n,seconds??o.freshness_seconds)};if(values.includes(o.value))row.value=o.value;else row.defects.push('invalid-evidence');
 if(n.record.key.namespace!==owner.key.namespace||o.subject.namespace!==owner.key.id||o.subject.revision!==owner.revision||o.meaning_class!=='declared')row.defects.push('scope-mismatch');
 row.defects.push(...index.dependencies(n,seconds??o.freshness_seconds));row.defects=distinct(row.defects);return row;
}
function referenceDefects(index,references,seconds){return distinct(references.flatMap(r=>{const n=index.find(r);return n?index.dependencies(n,seconds??n.record.payload.freshness_seconds):['missing'];}));}
function assessResponse(c,index,policy){
 const p=policy.payload,correction=p.correction,seconds=correction?.observation_seconds,identity=recordRef(policy);
 const structure=Object.fromEntries(['trigger','decision_rule','enforcement_point','expected_measure','recording_failure','urgent_route'].map(k=>[k,!!p[k].trim()]));structure.bypass_assumptions=p.bypass_assumptions.length>0&&p.bypass_assumptions.every(x=>!!x.trim());
 const evidence=RESPONSE_SLOTS.slice(0,4).map(slot=>proposalSlot(index,policy,p.authority_refs,slot,slot==='recording'?RECORDING_STATES:[true],seconds));
 const bySlot=slot=>evidence.find(x=>x.slot===slot), recording=bySlot('recording'),urgent=bySlot('urgent-authority');
 const row={policy:identity,promise:p.promise,qualification:'unqualified',basis:'hypothetical-review',responder:p.responder,response_seconds:p.response_seconds,authority_refs:p.authority_refs,structure,evidence,recording:{declared:recording.value,effective:recording.defects.length?'unknown':recording.value,defects:[...recording.defects]},urgent:{authority:urgent.defects.length||!structure.urgent_route?'unknown':'declared',route_present:structure.urgent_route,execution_authorized:false},correction:null,trace:null,scenarios:[],defects:[...index.find(identity).defects,...referenceDefects(index,[p.promise,...p.authority_refs],seconds)],execution_authorized:false};
 if(!Object.values(structure).every(Boolean))row.defects.push('inadequate');
 if(p.responder===null)row.defects.push('missing-owner');if(p.response_seconds===null)row.defects.push('missing-capacity');
 for(const slot of ['response-authority','capacity','recording'])row.defects.push(...bySlot(slot).defects);
 if(row.recording.effective==='required-failed')row.defects.push('recording-required');
 const promise=index.find(p.promise);if(promise?.record.payload.accountable_role===null)row.defects.push('missing-owner');
 if(correction){
  const q=correction,required=['targets','admissible_starts','environment_assumptions','invariants','permitted_corrections'];
  const present=Object.fromEntries(required.map(k=>[k,q[k].length>0&&q[k].every(x=>!!x.trim())]));present.progress_measure=!!q.progress_measure.trim();
  row.correction={structure:present,observation_seconds:q.observation_seconds,max_attempts:q.max_attempts,max_elapsed_seconds:q.max_elapsed_seconds,resource_budget:q.resource_budget,stop_rules:q.stop_rules.filter(x=>CORRECTION_STOPS.includes(x)),recovery_role:q.recovery_role,recovery_authority:q.recovery_authority,prerequisite_evidence:q.prerequisite_evidence};
  if(!Object.values(present).every(Boolean)||!CORRECTION_STOPS.every(x=>q.stop_rules.includes(x)))row.defects.push('inadequate');
  if(q.stop_rules.some(x=>!CORRECTION_STOPS.includes(x))||new Set(q.stop_rules).size!==q.stop_rules.length)row.defects.push('unsupported');
  evidence.push(proposalSlot(index,policy,q.prerequisite_evidence,'applicability',[true],seconds),proposalSlot(index,policy,q.prerequisite_evidence,'paper-trace',['hypothetical'],seconds),proposalSlot(index,policy,q.recovery_authority,'recovery-authority',[true],seconds));
  row.defects.push(...referenceDefects(index,[...q.prerequisite_evidence,...q.recovery_authority],seconds),...evidence.slice(4).flatMap(x=>x.defects));
  const traceEvidence=bySlot('paper-trace'),n=traceEvidence.reference?index.find(traceEvidence.reference):null;
  if(n&&n.record.payload.evidence.length===1){
   const artifact=n.record.payload.evidence[0],source=index.artifact(artifact);row.trace={observation:n.reference,artifact};row.defects.push(...source.defects);
   if(!source.defects.length){
    try{
     const trace=parseStrict(Buffer.from(source.artifact.content_utf8),{maxBytes:LIMITS.artifact});shape(trace,['schema','policy','promise','scenarios']);check(trace.schema==='uwh.assurance.hypothetical-trace.v1');subject(trace.policy);ref(trace.promise,'promise');check(same(trace.policy,{namespace:policy.key.namespace,id:policy.key.id,revision:policy.revision})&&same(trace.promise,p.promise),'scope-mismatch');list(trace.scenarios,traceScenario,9);check(trace.scenarios.length>0);unique(trace.scenarios,x=>x.id);
     row.scenarios=trace.scenarios.map(s=>assessScenario(c,s,q,n.record.payload.observed_at,traceEvidence.defects));
     if(row.scenarios.some(x=>x.defects.length))row.defects.push('invalid-evidence');
    }catch(error){if(!(error instanceof AssuranceError))throw error;row.defects.push(error.code==='scope-mismatch'?'scope-mismatch':'invalid-evidence');}
   }
  }else row.defects.push('missing-evidence');
 }
 row.defects=distinct(row.defects);if(!row.defects.length)row.qualification='proposed-qualified';return row;
}
function assessScenario(c,s,q,observedAt,evidenceDefects){
 const row={id:s.id,assessor:s.assessor,assessed_at:s.assessed_at,declared_outcome:s.outcome,applicable:s.applicable,attempts:s.attempts,elapsed_seconds:s.elapsed_seconds,resource_used:s.resource_used,resource_unit:s.resource_unit,declared_stop:s.stop,declared_recovery:s.recovery,effective_disposition:s.outcome,stop:s.stop,recovery:s.recovery,defects:[...evidenceDefects]};
 const unknown=s.attempts.some(x=>x.effect==='unknown'),exhausted=s.attempts.length===q.max_attempts||s.elapsed_seconds===q.max_elapsed_seconds||s.resource_used===q.resource_budget.maximum;
 if(s.assessed_at>c.evaluation_at||observedAt===null||s.assessed_at>observedAt)row.defects.push('clock-uncertain');
 if(s.resource_unit!==q.resource_budget.unit)row.defects.push('scope-mismatch');
 if(s.attempts.length>q.max_attempts||s.elapsed_seconds>q.max_elapsed_seconds||s.resource_used>q.resource_budget.maximum)row.defects.push('budget-exceeded');
 const expectedStop={'target-reached':'target-reached','stable-but-wrong':'no-progress',oscillation:'oscillation',regression:'regression','no-progress':'no-progress',blocked:'applicability-failure',exhausted:'budget-exhausted','unknown-effect':'unknown-effect','out-of-envelope':'applicability-failure'}[s.outcome];
 const expectedRecovery=s.outcome==='target-reached'?'none':s.outcome==='unknown-effect'?'reconcile':'review';
 if(s.stop!==expectedStop||s.recovery!==expectedRecovery)row.defects.push('invalid-evidence');
 if(['blocked','out-of-envelope'].includes(s.outcome)?s.applicable===true:s.outcome!=='unknown-effect'&&s.applicable!==true)row.defects.push('invalid-evidence');
 if(s.outcome==='exhausted'&&!exhausted||s.outcome==='unknown-effect'&&!unknown||unknown&&s.outcome!=='unknown-effect')row.defects.push('invalid-evidence');
 row.defects=distinct(row.defects);
 if(row.defects.length){row.effective_disposition='indeterminate';row.stop=unknown?'unknown-effect':'review-required';row.recovery=unknown?'reconcile':'review';}
 return row;
}
function assessChange(c,index,proposal){
 const p=proposal.payload,identity=recordRef(proposal),review=proposalSlot(index,proposal,p.evidence,'change-review',['material','non-material']);
 const row={proposal:identity,target:p.target,affected_promises:p.affected_promises,evidence:p.evidence,review,review_role:p.review_role,declared_requalification:p.requalification,requalification:'unknown',status:'proposed-not-applied',basis:'producer-declared',defects:[...index.find(identity).defects,...referenceDefects(index,[p.target,...p.affected_promises,...p.evidence]),...review.defects]};
 if(!p.reason.trim()||!p.proposed_change.trim()||!p.recovery_plan.trim()||!p.affected_promises.length)row.defects.push('inadequate');
 const target=index.find(p.target),required=target?.record.kind==='promise'?target.reference:target?.record.kind==='response-policy'?target.record.payload.promise:null;
 if(required&&!p.affected_promises.some(x=>same(x,required)))row.defects.push('scope-mismatch');
 row.defects=distinct(row.defects);
 if(!row.defects.length){row.requalification=review.value==='material'?'required':p.requalification;if(review.value==='material'&&p.requalification!=='required')row.defects.push('requalification-required');}
 return row;
}
