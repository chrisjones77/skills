// Normalized, unsigned history review. This is a new interchange format, not a
// migration of any saved operational record. No filesystem or process effects.
import {check,parseStrict,encode,hashRaw} from './encoding.mjs';
import {shape,digest,time} from './evaluate.mjs';
const unique=a=>[...new Set(a)];
const text=(s,n=128)=>check(typeof s==='string'&&s.trim().length>0&&Buffer.byteLength(s)<=n&&!/[\u0000-\u001f\u007f]/.test(s));
const nullable=(v,fn)=>{if(v!==null)fn(v);};
const tip=v=>{if(v!=='none')digest(v);};
const strings=a=>{check(Array.isArray(a)&&a.length<=512);a.forEach(v=>text(v));};
const reconciliation=r=>{if(r===null)return;shape(r,['prior','scope_key','owner_ref','addressed_holds']);tip(r.prior);digest(r.scope_key);nullable(r.owner_ref,text);strings(r.addressed_holds);};
function record(r){
 shape(r,'schema record_id created_at scope_key owner review_due_at execution_authorized capture_id workflow_sha256 declaration_sha256 actor decision_source state decision_at human_use_at evidence_challenge evidence session_id report_sha256 prior holds reconciliation limitations invalidators fresh_until'.split(' '));
 check(r.schema==='uwh.history.disposition.v1'&&r.execution_authorized===false);
 text(r.record_id);digest(r.scope_key);time(r.created_at);time(r.review_due_at);
 check(Date.parse(r.review_due_at)<=Date.parse(r.created_at)+2592000000);
 for(const k of ['owner','capture_id','actor','decision_source','session_id'])nullable(r[k],text);
 for(const k of ['workflow_sha256','declaration_sha256','evidence_challenge','report_sha256'])nullable(r[k],digest);
 for(const k of ['decision_at','human_use_at','fresh_until'])nullable(r[k],time);
 check(['proposed','accepted','rejected','deferred','withdrawn'].includes(r.state));
 if(r.state!=='accepted')check(r.human_use_at===null);
 tip(r.prior);strings(r.holds);strings(r.invalidators);text(r.limitations,2048);reconciliation(r.reconciliation);
 check(Array.isArray(r.evidence)&&r.evidence.length<=16);
 for(const e of r.evidence){shape(e,['slot','sha256','bytes','schema']);text(e.slot);digest(e.sha256);text(e.schema);check(Number.isSafeInteger(e.bytes)&&e.bytes>=0&&e.bytes<=65536);}
}
export function reviewHistory(inputBytes){
 const input=parseStrict(inputBytes,{maxBytes:1048576,maxDepth:12});
 shape(input,['schema','declaration','expected_tip','records']);check(input.schema==='uwh.history.case.v1');
 const d=input.declaration;shape(d,['owner','scope_key','created_at','history']);nullable(d.owner,text);digest(d.scope_key);time(d.created_at);
 shape(d.history,['complete','authority_ref','reconciliation']);check(typeof d.history.complete==='boolean');nullable(d.history.authority_ref,text);reconciliation(d.history.reconciliation);
 tip(input.expected_tip);check(Array.isArray(input.records)&&input.records.length<=32);
 const entries=input.records.map(e=>{shape(e,['content_utf8','sha256']);check(typeof e.content_utf8==='string');const bytes=Buffer.from(e.content_utf8);digest(e.sha256);check(hashRaw(bytes)===e.sha256,'digest-mismatch');const r=parseStrict(bytes,{maxBytes:16384,maxDepth:12});record(r);return {record:r,sha256:e.sha256};});
 const result=historyResults(entries,d,input.expected_tip);
 return {schema:'uwh.history.review.v1',...result,current_use:'hold',execution_authorized:false,human_acceptance:'not-established',limitations:['unsigned-supplied-history','acceptance-artifact-bytes-not-verified','not-host-qualification']};
}
function acceptedBindings(r){
 const roles={observation:['uwh.history.observation.v1',65536],receipt:['uwh.history.capture.v1',2048],assessment:['uwh.history.assessment.v1',8192],execution:['uwh.history.execution.v1',24576]};
 return r.workflow_sha256&&r.declaration_sha256&&r.owner&&r.actor===r.owner&&r.decision_source&&r.capture_id&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(r.capture_id)&&r.human_use_at&&r.fresh_until&&r.evidence_challenge&&r.session_id&&r.report_sha256&&r.evidence.length===4&&Object.entries(roles).every(([slot,[schema,max]])=>r.evidence.filter(e=>e.slot===slot&&e.schema===schema&&e.bytes>0&&e.bytes<=max).length===1)&&Date.parse(r.human_use_at)===Date.parse(r.decision_at)&&Date.parse(r.human_use_at)<Date.parse(r.fresh_until);
}

function historyResults(entries,d,expectedTip){
 const groups=new Map(),byHash=new Map(),children=new Map();
 for(const e of entries){const id=e.record.record_id;groups.set(id,[...(groups.get(id)||[]),e]);byHash.set(e.sha256,e);const prior=e.record.prior;children.set(prior,new Set([...(children.get(prior)||[]),e.sha256]));}
 const global=[];if(!d.history.complete||!d.history.authority_ref)global.push('history-authority-unconfirmed');
 if((expectedTip==='none'&&entries.length)||(expectedTip!=='none'&&!byHash.has(expectedTip)))global.push('history-tip-missing');
 if(new Set(entries.map(e=>e.sha256)).size!==entries.length)global.push('history-duplicate');
 const cache=new Map();
 const assess=(e,visiting=new Set())=>{
  if(cache.has(e.sha256))return cache.get(e.sha256);
  const r=e.record,conflict=new Set(groups.get(r.record_id).map(x=>x.sha256)).size>1,defects=[];
  if(visiting.has(e.sha256))return ['history-cycle'];
  const next=new Set(visiting).add(e.sha256);
  if(conflict)defects.push('history-content-conflict');
  if((children.get(r.prior)?.size||0)>1)defects.push('history-fork');
  if(r.owner!==d.owner)defects.push('history-owner-mismatch');
  if(!r.actor||!r.decision_source||!r.decision_at)defects.push('history-attribution-missing');
  if(r.decision_at&&(Date.parse(r.decision_at)>Date.parse(d.created_at)||Date.parse(r.decision_at)>Date.parse(r.created_at)))defects.push('history-time-conflict');
  if(r.state==='accepted'&&!acceptedBindings(r))defects.push('history-acceptance-unconfirmed');
  if(r.prior!=='none'){
   const parent=byHash.get(r.prior);
   if(!parent)defects.push('history-predecessor-missing');
   else {const inherited=assess(parent,next),recon=r.reconciliation;
    const valid=recon&&recon.prior===r.prior&&recon.scope_key===parent.record.scope_key&&recon.owner_ref;
    // Reconcile scope at this exact historical edge, not against a later declaration.
    if(parent.record.scope_key!==r.scope_key&&!valid)defects.push('history-scope-mismatch');
    if(recon&&!valid)defects.push('history-reconciliation-invalid');
    defects.push(...inherited.filter(reason=>!(valid&&!reason.startsWith('history-')&&recon.addressed_holds.includes(reason))));
    if(Date.parse(parent.record.created_at)>Date.parse(r.created_at)||(parent.record.decision_at&&r.decision_at&&Date.parse(parent.record.decision_at)>Date.parse(r.decision_at)))defects.push('history-time-conflict');}
  }
  defects.push(...r.holds);
  if(['deferred','rejected','withdrawn'].includes(r.state))defects.push('owner-'+r.state);
  const result=unique(defects);cache.set(e.sha256,result);return result;
 };
 const results=entries.map(e=>({record_id:e.record.record_id,sha256:e.sha256,state:e.record.state,conflict:new Set(groups.get(e.record.record_id).map(x=>x.sha256)).size>1,reasons:assess(e)}));
 const reachable=new Set();let at=expectedTip;
 while(at!=='none'&&byHash.has(at)&&!reachable.has(at)){reachable.add(at);at=byHash.get(at).record.prior;}
 if(entries.some(e=>!reachable.has(e.sha256)))global.push('history-unselected-branch');
 const all=unique([...global,...(results.find(r=>r.sha256===expectedTip)?.reasons||[]),...results.filter(r=>!reachable.has(r.sha256)).flatMap(r=>r.reasons)]),recon=d.history.reconciliation;
 // A reconciliation can settle named prior human holds, never structural uncertainty.
 const validRecon=recon&&recon.prior===expectedTip&&byHash.has(expectedTip)&&recon.scope_key===byHash.get(expectedTip).record.scope_key&&recon.owner_ref;
 const reasons=all.filter(reason=>!(validRecon&&!reason.startsWith('history-')&&recon.addressed_holds.includes(reason)));
 const selected=byHash.get(expectedTip);
 if(selected&&selected.record.scope_key!==d.scope_key&&!validRecon)reasons.push('history-scope-mismatch');
 if(recon&&!validRecon)reasons.push('history-reconciliation-invalid');
 return {results,reasons:unique(reasons),historical:byHash.get(expectedTip)?.record.state??null};
}
