import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCase,recordRef} from '../evaluate.mjs';
import {validateReport,renderReport} from '../report.mjs';
import {loadCase,loadExpected,editRecord} from './support.mjs';
const host=c=>c.records.find(r=>r.kind==='host'&&r.key.id==='complete-host');
const cap=(r,name='uwh',id='complete-host')=>r.host_findings.find(x=>x.host.id===id&&x.capability===name);
const base=(r,name='uwh')=>r.baseline_findings.find(x=>x.host.id==='complete-host'&&x.component===name);
const observation=c=>c.records.find(r=>r.kind==='observation'&&r.key.id==='complete-host-uwh');
for(const id of ['AT-11','AT-12'])test(id+' matches separately authored host and baseline outcomes',()=>{
 const c=loadCase(id),before=JSON.stringify(c),expected=loadExpected(id),r=evaluateCase(c);validateReport(r);
 for(const [hostId,capabilities] of Object.entries(expected.hosts))for(const [name,wanted] of Object.entries(capabilities)){const actual=cap(r,name,hostId);assert.ok(actual,name);assert.deepEqual(['implemented','available','qualified','authorized'].map(k=>actual[k]),wanted,hostId+'/'+name);}
 for(const [hostId,baselines] of Object.entries(expected.baselines))for(const [name,wanted] of Object.entries(baselines)){const actual=r.baseline_findings.find(x=>x.host.id===hostId&&x.component===name);assert.ok(actual,name);assert.deepEqual([actual.installed.effective_state,actual.candidate.effective_state,actual.qualification.effective_state,actual.adoption.effective_disposition],wanted,hostId+'/'+name);}
 assert.equal(JSON.stringify(c),before);assert.equal(r.execution_authorized,false);assert.equal(r.human_acceptance,'not_established');
});
test('accepted candidate B is distinct from installed and qualified A',()=>{
 const r=evaluateCase(loadCase('AT-11')),b=base(r);assert.equal(b.installed.declared.identity.revision,'A');assert.equal(b.candidate.declared.identity.revision,'B');assert.equal(b.qualification.declared.identity.revision,'A');assert.equal(b.adoption.declared.candidate_revision,'B');assert.equal(b.adoption.effective_disposition,'accepted');assert.equal(cap(r).qualified,'yes');
 const outbox=base(r,'outbox');assert.equal(outbox.qualification.declared.identity.revision,'B');assert.equal(outbox.installed.effective_state,'absent');assert.equal(cap(r,'outbox').qualified,'unknown');
});
for(const [name,mutate] of [
 ['missing component association',c=>host(c).payload.capabilities[0].components=['missing']],
 ['empty component association',c=>host(c).payload.capabilities[0].components=[]],
 ['wrong qualification digest',c=>host(c).payload.baselines[0].qualification.identity.sha256='c'.repeat(64)],
 ['candidate-only qualification',c=>host(c).payload.baselines[0].qualification.identity=structuredClone(host(c).payload.baselines[0].candidate.identity)],
 ['wrong intended use',c=>host(c).payload.baselines[0].qualification.intended_use='publish'],
 ['future qualification',c=>host(c).payload.baselines[0].qualification.at='2026-11-16T12:01:00.000Z'],
 ['missing host evidence',c=>host(c).payload.evidence=[]],
 ['blank isolation',c=>host(c).payload.filesystem_boundary=' '],
 ['wrong component evidence',c=>{const b=host(c).payload.baselines;b[0].qualification.evidence=b[2].qualification.evidence;}],
 ['wrong host evidence',c=>editRecord(c,observation(c),r=>r.payload.subject.namespace='other-host')],
 ['stale component evidence',c=>editRecord(c,observation(c),r=>r.payload.observed_at='2026-11-16T11:58:00.000Z')],
 ['missing receipt',c=>c.deliveries=c.deliveries.filter(d=>d.observation.id!=='complete-host-uwh')],
 ['missing installed evidence',c=>host(c).payload.baselines[0].installed.evidence=[]]
])test('dependent qualification holds: '+name,()=>{const c=loadCase('AT-11');mutate(c);const r=evaluateCase(c);validateReport(r);assert.equal(cap(r).qualified,'unknown');assert.equal(cap(r,'adapter').implemented,'yes');});
test('unqualified, unavailable and unauthorized stay separate and evidence backed',()=>{
 const c=loadCase('AT-11'),p=host(c).payload;p.capabilities[0].qualified.value='no';let r=evaluateCase(c);assert.equal(cap(r).available,'yes');assert.equal(cap(r).qualified,'no');assert.equal(cap(r).authorized,'yes');p.capabilities[0].qualified.evidence=[];assert.equal(cap(evaluateCase(c)).qualified,'unknown');
 p.capabilities[0].available.value='no';p.capabilities[0].authorized.value='no';r=evaluateCase(c);assert.equal(cap(r).available,'no');assert.equal(cap(r).authorized,'no');
});
test('declared invalidation triggers alone do not claim an occurred change',()=>{const r=evaluateCase(loadCase('AT-11'));assert.equal(cap(r).qualified,'yes');assert.equal(cap(r).context.changes.length,0);});
for(const cause of ['package','provider','permission','data-class','intended-use'])test('scoped '+cause+' change holds only dependent readiness',()=>{
 const c=loadCase('AT-12'),p=host(c).payload;p.evidence=p.evidence.filter(x=>!x.id.startsWith('change-')||x.id==='change-'+cause);p.capabilities[0].authorized.value='yes';
 const r=evaluateCase(c);validateReport(r);assert.equal(cap(r).qualified,'unknown');assert.equal(cap(r).authorized,['permission','intended-use'].includes(cause)?'unknown':'yes');assert.equal(cap(r,'adapter').qualified,'yes');assert.equal(cap(r,'adapter').authorized,'yes');assert.ok(cap(r).defects.includes('requalification-required'));
});
test('concurrent change causes retain evidence without fabricated semantic conflict',()=>{const r=evaluateCase(loadCase('AT-12'));assert.equal(cap(r).context.changes.length,5);assert.ok(!r.record_findings.some(x=>x.code==='semantic-conflict'));assert.equal(cap(r).authorized,'no');});
test('newer qualification and stale occurrence do not silently clear a change',()=>{
 const c=loadCase('AT-12');host(c).payload.baselines[0].qualification.at='2026-11-16T12:00:25.000Z';host(c).payload.qualification_at='2026-11-16T12:00:25.000Z';const event=c.records.find(r=>r.key.id==='change-package');editRecord(c,event,r=>r.payload.observed_at='2026-11-16T11:58:00.000Z');const r=evaluateCase(c);assert.equal(cap(r).qualified,'unknown');assert.equal(base(r).qualification.declared.state,'yes');assert.ok(cap(r).defects.includes('changed-baseline'));
});
test('unsupported occurrence, missing target and conflicting host do not yield readiness',()=>{
 for(const scenario of ['token','scope','missing','conflict']){const c=loadCase('AT-12'),event=c.records.find(r=>r.key.id==='change-package');if(scenario==='token')editRecord(c,event,r=>r.payload.coverage=['change:unsupported']);if(scenario==='scope')editRecord(c,event,r=>r.payload.subject.id='absent-component');if(scenario==='missing')c.records=c.records.filter(r=>r!==event);if(scenario==='conflict'){const h=structuredClone(host(c));h.payload.adapter.version='different';c.records.push(h);}const r=evaluateCase(c);validateReport(r);assert.equal(cap(r).qualified,'unknown');assert.equal(cap(r,'adapter').qualified,'unknown');}
});
test('adoption mismatch, missing evidence and future decisions remain unresolved',()=>{
 for(const scenario of ['digest','use','evidence','future','conflict']){const c=loadCase('AT-11'),d=c.records.find(r=>r.key.id==='complete-host-uwh-adoption');if(scenario==='conflict'){const other=structuredClone(d);other.payload.disposition='rejected';c.records.push(other);}else editRecord(c,d,r=>{if(scenario==='digest')r.payload.candidate_digest='c'.repeat(64);if(scenario==='use')r.payload.intended_use='publish';if(scenario==='evidence')r.payload.evidence=[];if(scenario==='future')r.payload.decided_at='2026-11-16T12:01:00.000Z';});const r=evaluateCase(c);validateReport(r);assert.equal(base(r).adoption.effective_disposition,'unknown');assert.equal(base(r).installed.effective_state,'present');}
});
test('unknown unsupported absence and source availability are not filled from adoption',()=>{const c=loadCase('AT-11'),p=host(c).payload;p.baselines[1].installed.evidence=[];p.baselines[0].candidate.evidence=[];const r=evaluateCase(c);assert.equal(base(r,'outbox').installed.effective_state,'unknown');assert.equal(base(r).candidate.effective_state,'unknown');assert.equal(base(r).adoption.effective_disposition,'unknown');assert.equal(cap(r).qualified,'yes');});
test('JSON/text retains declarations and host context without raw prose or new authority',()=>{
 const c=loadCase('AT-12');host(c).payload.filesystem_boundary='DO-NOT-ECHO-HOST-CONTEXT';const r=evaluateCase(c);validateReport(r);const json=renderReport(r,'json'),text=renderReport(JSON.parse(json),'text');assert.ok(!text.includes('DO-NOT-ECHO-HOST-CONTEXT'));assert.equal(cap(r).declared.qualified.value,'yes');assert.equal(cap(r).qualified,'unknown');assert.match(text,/simulated host declaration/i);assert.match(text,/installed/);assert.match(text,/candidate/);assert.match(text,/producer-declared/);
});
test('report refuses baseline promotion and inconsistent adoption or qualification links',()=>{
 for(const change of [r=>base(r,'outbox').installed.effective_state='present',r=>base(r).adoption.declared.candidate_digest='c'.repeat(64),r=>cap(r,'outbox').qualified='yes']){const r=evaluateCase(loadCase('AT-11'));change(r);assert.throws(()=>validateReport(r));}
});
test('change occurrence is not ordinary installation, capability or adoption support',()=>{
 const c=loadCase('AT-12'),h=host(c),event=h.payload.evidence.find(x=>x.id==='change-package');h.payload.capabilities[0].implemented.evidence=[event];h.payload.baselines[0].installed.evidence=[event];const r=evaluateCase(c);validateReport(r);assert.equal(cap(r).implemented,'unknown');assert.equal(base(r).installed.effective_state,'unknown');assert.ok(cap(r).state_defects.implemented.includes('invalid-evidence'));
});
test('non-observation evidence and future host date cannot qualify a host',()=>{
 const c=loadCase('AT-11'),h=host(c);h.payload.evidence=[h.payload.baselines[0].adoption];h.payload.qualification_at='2026-11-16T12:01:00.000Z';const r=evaluateCase(c);validateReport(r);assert.equal(cap(r).qualified,'unknown');assert.equal(cap(r).available,'yes');
});
test('saved report preserves per-state defects and occurrence evidence association',()=>{
 const r=evaluateCase(loadCase('AT-11'));cap(r,'uwh','limited-host').qualified='yes';assert.throws(()=>validateReport(r));
 const changed=evaluateCase(loadCase('AT-12'));cap(changed).context.evidence=[];assert.throws(()=>validateReport(changed));
});
test('conflicting occurrence identity cannot select a convenient component or cause',()=>{
 const c=loadCase('AT-12'),h=host(c);h.payload.evidence=h.payload.evidence.filter(x=>!x.id.startsWith('change-')||x.id==='change-package');h.payload.capabilities[0].authorized.value='yes';const conflict=structuredClone(c.records.find(r=>r.key.id==='change-package'));conflict.payload.subject.id='adapter';conflict.payload.coverage=['change:permission'];c.records.push(conflict);
 const r=evaluateCase(c);validateReport(r);for(const name of ['uwh','adapter']){assert.equal(cap(r,name).qualified,'unknown');assert.equal(cap(r,name).authorized,'unknown');}assert.ok(cap(r).context.changes[0].defects.includes('content-conflict'));assert.deepEqual(cap(r).context.changes[0].causes,['unknown']);
});
test('saved known states require resolvable host-scoped evidence, including adoption',()=>{
 for(const mutate of [
  r=>cap(r).declared.implemented.evidence[0].sha256='0'.repeat(64),
  r=>base(r).installed.declared.evidence[0].sha256='0'.repeat(64),
  r=>base(r).qualification.declared.evidence[0]=base(r,'adapter').qualification.declared.evidence[0],
  r=>base(r).adoption.evidence=[],
  r=>cap(r).declared.available.evidence[0]=cap(r,'uwh','limited-host').declared.available.evidence[0]
 ]){const r=JSON.parse(renderReport(evaluateCase(loadCase('AT-11')),'json'));mutate(r);assert.throws(()=>validateReport(r));}
});
test('saved change targets and causes must match the retained occurrence context',()=>{
 for(const mutate of [x=>x.components=['nonexistent'],x=>x.components=['adapter'],x=>x.causes=['permission']]){
  const r=JSON.parse(renderReport(evaluateCase(loadCase('AT-12')),'json'));for(const h of r.host_findings)mutate(h.context.changes[0]);assert.throws(()=>validateReport(r));
 }
});
test('semantically invalid occurrence remains a renderable conservative finding',()=>{
 const c=loadCase('AT-12'),event=c.records.find(r=>r.key.id==='change-package');editRecord(c,event,r=>r.payload.meaning_class='declared');const r=evaluateCase(c);validateReport(r);assert.equal(cap(r).qualified,'unknown');assert.equal(cap(r,'adapter').qualified,'unknown');assert.ok(cap(r).context.changes[0].defects.includes('invalid-evidence'));assert.deepEqual(cap(r).context.changes[0].causes,['unknown']);assert.ok(renderReport(r,'text').length>0);
});
