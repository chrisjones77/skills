import {buildManifest,verifyManifest} from '../manifest.mjs';
import {projectIntake} from '../intake.mjs';
import {inspectWorkIntake} from '../../unified-work-harness/bundle.mjs';
import {inspectBinding} from '../binding.mjs';
import {reviewIntake} from '../../unified-work-harness/intake.mjs';
import {offerCoordination,inspectCoordination,respond,reoffer,handoff} from '../../unified-work-harness/coordination.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,linkSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const fixture=JSON.parse(readFileSync(new URL('./golden-v1.json',import.meta.url),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const v of fixture.vectors){
 const root=mkdtempSync(join(tmpdir(),'speckit-golden-'));
 try{
 const env={PATH:process.env.PATH,HOME:root,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_AUTHOR_NAME:fixture.git.name,GIT_AUTHOR_EMAIL:fixture.git.email,GIT_COMMITTER_NAME:fixture.git.name,GIT_COMMITTER_EMAIL:fixture.git.email,GIT_AUTHOR_DATE:fixture.git.date,GIT_COMMITTER_DATE:fixture.git.date,LC_ALL:'C',TZ:'UTC'};
 const git=(...args)=>execFileSync('git',args,{cwd:root,env,stdio:['ignore','pipe','pipe']});
 git('init','--object-format='+v.git_object_format,'--initial-branch='+fixture.git.branch,'--template=');
 const dir=join(root,'specs','001-example');mkdirSync(dir,{recursive:true});
 const artifacts=Object.keys(fixture.files).sort().map(role=>{
 const path='specs/001-example/'+role+'.md', bytes=Buffer.from(fixture.files[role],'utf8');
 writeFileSync(join(root,path),bytes,{mode:0o644});
 return {role,path,size_bytes:bytes.length,sha256:hash(bytes)};
 });
 git('add','--','specs');git('-c','commit.gpgsign=false','commit','-m',fixture.git.message);
 const git_revision=git('rev-parse','HEAD').toString().trim();
 assert.equal(git('rev-parse','--show-object-format').toString().trim(),v.git_object_format);
 assert.equal(git('status','--porcelain=v1','--untracked-files=all').length,0);
 const canonical=JSON.stringify({schema_version:'speckit-artifact-manifest.v1',feature_id:'001-example',git_object_format:v.git_object_format,git_revision,artifacts,selected_task_ids:['T001','T002']});
 assert.equal(canonical,v.canonical);
 assert.equal(hash(canonical),v.sha256);
 const options={root,featureId:'001-example',revision:git_revision,objectFormat:v.git_object_format,taskIds:['T002','T001']};
 const actual=buildManifest(options);
 assert.equal(actual.canonical,v.canonical);assert.equal(actual.sha256,v.sha256);assert.equal(actual.execution_authorized,false);
 assert.deepEqual(verifyManifest(v.canonical,options),actual);
 for(const bad of [v.canonical+'\n',v.canonical.replace('"feature_id"','"unknown"'),v.canonical.replace('"feature_id":','"feature_id":"duplicate","feature_id":')])assert.throws(()=>verifyManifest(bad,options));
 assert.throws(()=>buildManifest({...options,revision:'0'.repeat(git_revision.length)}));
 assert.throws(()=>buildManifest({...options,taskIds:['T999']}));
 assert.throws(()=>buildManifest({...options,taskIds:['T001','T001']}));
 writeFileSync(join(dir,'spec.md'),'changed');
 assert.throws(()=>buildManifest(options));
 writeFileSync(join(dir,'spec.md'),fixture.files.spec);
 writeFileSync(join(root,'untracked'),'fixture');
 assert.throws(()=>buildManifest(options));rmSync(join(root,'untracked'));
 git('update-index','--assume-unchanged','specs/001-example/spec.md');
 assert.throws(()=>buildManifest(options));git('update-index','--no-assume-unchanged','specs/001-example/spec.md');
 assert.deepEqual(buildManifest(options),actual);
 assert.equal(git('status','--porcelain=v1','--untracked-files=all').length,0);
 // Filesystem controls: use committed perturbations where necessary so dirty status cannot mask the intended gate.
 const spec=join(dir,'spec.md'), rel='specs/001-example/spec.md';
 const commit=()=>{git('add','--all');git('-c','commit.gpgsign=false','commit','-m','Negative fixture');return {...options,revision:git('rev-parse','HEAD').toString().trim()};};
 const restore=()=>{git('reset','--hard',git_revision);git('clean','-fd');};
 linkSync(spec,join(root,'.git','hardlink-fixture'));
 assert.throws(()=>buildManifest(options),/Unsupported artifact/);
 rmSync(join(root,'.git','hardlink-fixture'));
 rmSync(spec);symlinkSync('plan.md',spec);
 assert.throws(()=>buildManifest(commit()),/Symlink/);restore();
 writeFileSync(spec,Buffer.alloc(4*1024*1024+1));
 assert.throws(()=>buildManifest(commit()),/Unsupported artifact/);restore();
 writeFileSync(join(dir,'SPEC.md'),'alias');
 assert.throws(()=>buildManifest(commit()),/Ambiguous path/);restore();
 rmSync(spec);
 assert.throws(()=>buildManifest(commit()),/Ambiguous path/);restore();
 git('update-index','--skip-worktree',rel);
 assert.throws(()=>buildManifest(options),/Unsupported index flags/);
 git('update-index','--no-skip-worktree',rel);
 assert.deepEqual(buildManifest(options),actual);
 // A gitlink at a required artifact path must not be treated as a blob.
 rmSync(spec);
 git('update-index','--force-remove',rel);
 git('update-index','--add','--cacheinfo','160000,'+git_revision+','+rel);
 mkdirSync(spec);
 git('-c','commit.gpgsign=false','commit','-m','Gitlink negative fixture');
 assert.throws(()=>buildManifest({...options,revision:git('rev-parse','HEAD').toString().trim()}));
 rmSync(spec,{recursive:true,force:true});restore();
 assert.throws(()=>buildManifest({...options,objectFormat:v.git_object_format==='sha1'?'sha256':'sha1'}),/Invalid revision/);
 assert.throws(()=>buildManifest({...options,taskIds:['T001','T001']}));
 assert.deepEqual(buildManifest(options),actual);
 const intake={outcome:'Verify synthetic source',exclusions:['No source writes'],assignee:{kind:'human',id:'fixture-worker'},accountableHuman:'fixture-owner',authority:{allowed:['read-source'],prohibited:['write-source','external-network']},dataClass:'public',resources:{effortMinutes:15,dependencies:['git'],reviewerAvailability:'available',deadline:'none'},acceptance:{checks:['Verify source bytes'],reviewer:'fixture-reviewer'},escalation:{stopConditions:['Mismatch'],contact:'fixture-owner',mayPause:true},concerns:[]};
 const before=JSON.stringify(intake);
 assert.equal(inspectWorkIntake(intake).intake_status,'complete_for_review');
 const projection=projectIntake({canonical:v.canonical,options,intake});
 assert.equal(JSON.stringify(intake),before);
 assert.equal(projection.execution_authorized,false);
 assert.equal(projection.inspection.intake_status,'complete_for_review');
 assert.equal(projection.manifest_sha256,v.sha256);
 assert.deepEqual(projection.intake.resources.dependencies,['git','speckit-manifest:v1:sha256:'+v.sha256]);
 assert.equal(projection.intake.acceptance.checks.length,2);
 const expected=structuredClone(intake);expected.resources.dependencies.push('speckit-manifest:v1:sha256:'+v.sha256);expected.acceptance.checks.push('Verify the bound Spec Kit manifest and demonstrate satisfaction of the selected requirements.');
 assert.deepEqual(projection.intake,expected);
 assert.throws(()=>projectIntake({canonical:v.canonical,options,intake:projection.intake}),/Existing manifest reference/);
 for(const dep of ['SPECKIT-MANIFEST:invalid',' speckit-manifest:v1:sha256:bad']){
 const bad=structuredClone(intake);bad.resources.dependencies.push(dep);
 assert.throws(()=>projectIntake({canonical:v.canonical,options,intake:bad}),/Existing manifest reference/);
 }
 for(const bad of [{...intake,concerns:['Open concern']},{...intake,dataClass:'restricted'},{...intake,unknown:true},{...intake,resources:{...intake.resources,reviewerAvailability:'unknown'}}]){
 const prior=JSON.stringify(bad);assert.throws(()=>projectIntake({canonical:v.canonical,options,intake:bad}));assert.equal(JSON.stringify(bad),prior);
 }
 for(const field of ['dependencies','checks']){
 const bad=structuredClone(intake);
 if(field==='dependencies')bad.resources.dependencies=Array.from({length:32},(_,i)=>'dep-'+i);
 else bad.acceptance.checks=Array.from({length:32},(_,i)=>'check-'+i);
 assert.throws(()=>projectIntake({canonical:v.canonical,options,intake:bad}),/Projected intake held/);
 }
 assert.throws(()=>projectIntake({canonical:v.canonical+'\n',options,intake}),/Manifest mismatch/);
 assert.equal(JSON.stringify(intake),before);
 assert.equal(git('status','--porcelain=v1','--untracked-files=all').length,0);
 const assessment={by:'fixture-reviewer',disposition:'clear',authority:'confirmed',scope:'consistent',concerns:'clear',availableMinutes:15,reviewerAvailable:true,evidenceRef:'synthetic-only',reviewedAt:new Date(Date.now()-1000).toISOString(),expiresAt:new Date(Date.now()+600000).toISOString()};
 const review=reviewIntake(JSON.stringify(projection.intake),assessment);
 assert.equal(review.disposition,'clear');
 const workspace={root,identity:root+'#fixture',revision:git_revision,status_digest:hash('')};
 const offer=(i=projection.intake,w=workspace,a=assessment)=>offerCoordination({intake:i,review:reviewIntake(JSON.stringify(i),a),id:'fixture-work',workspace:w,purpose:'0xB'});
 const record=offer();
 const assignmentDigest=inspectCoordination(record).assignmentDigest;
 const bindingOptions={canonical:v.canonical,options,record,assignmentDigest};
 const recordBefore=JSON.stringify(record);
 const binding=inspectBinding(bindingOptions);
 assert.equal(binding.manifest_sha256,v.sha256);
 assert.equal(binding.intake_sha256,review.intake_sha256);
 assert.equal(binding.review_sha256,review.review_sha256);
 assert.equal(binding.contract_status,'paused');
 assert.equal(binding.recipient_disposition,'offered');
 assert.equal(binding.review_status,'pending');
 assert.equal(binding.execution_authorized,false);
 assert.throws(()=>inspectBinding({...bindingOptions,assignmentDigest:'0'.repeat(64)}),/Stale assignment/);
 const changed=buildManifest({...options,taskIds:['T001']});
 assert.throws(()=>inspectBinding({...bindingOptions,canonical:changed.canonical,options:{...options,taskIds:['T001']}}),/Manifest dependency mismatch/);
 const changedProjection=projectIntake({canonical:changed.canonical,options:{...options,taskIds:['T001']},intake});
 const changedRecord=offer(changedProjection.intake);
 assert.notEqual(inspectCoordination(changedRecord).assignmentDigest,assignmentDigest);
 assert.notEqual(changedRecord.review.intake_sha256,record.review.intake_sha256);
 const wrongWorkspace=offer(projection.intake,{...workspace,revision:'0'.repeat(git_revision.length)});
 assert.throws(()=>inspectBinding({...bindingOptions,record:wrongWorkspace,assignmentDigest:inspectCoordination(wrongWorkspace).assignmentDigest}),/Workspace binding mismatch/);
 const tampered=structuredClone(record);tampered.intake.resources.dependencies.push('changed');
 assert.throws(()=>inspectBinding({...bindingOptions,record:tampered}));
 // Construct a genuinely reviewed offer using a short synthetic clock window, then inspect after expiry.
 const originalNow=Date.now;
 try{
 const base=originalNow();
 Date.now=()=>base;
 const expiring=offer(projection.intake,workspace,{...assessment,reviewedAt:new Date(base-1000).toISOString(),expiresAt:new Date(base+1000).toISOString()});
 const pin=inspectCoordination(expiring).assignmentDigest;
 Date.now=()=>base+2000;
 assert.throws(()=>inspectBinding({...bindingOptions,record:expiring,assignmentDigest:pin}),/expired|held/i);
 }finally{Date.now=originalNow;}
 assert.equal(JSON.stringify(record),recordBefore);
 assert.equal(git('status','--porcelain=v1','--untracked-files=all').length,0);
 // Explicit synthetic lifecycle transitions; adapter itself remains read-only.
 const recipient={by:'fixture-worker',assignmentDigest,note:'Synthetic checkpoint'};
 assert.throws(()=>respond(record,'resume',recipient));
 const accepted=respond(record,'accept',recipient);
 assert.equal(accepted.packet.status,'paused');
 assert.equal(accepted.packet.work_contract.disposition,'accepted');
 assert.equal(accepted.packet.handoff.current_writer,null);
 const revisedReview=reviewIntake(JSON.stringify(changedProjection.intake),assessment);
 const revised=reoffer(accepted,{by:'fixture-owner',assignmentDigest,note:'Selected tasks changed',intake:changedProjection.intake,review:revisedReview,workspace});
 const revisedDigest=inspectCoordination(revised).assignmentDigest;
 assert.notEqual(revisedDigest,assignmentDigest);
 assert.equal(revised.packet.status,'paused');
 assert.equal(revised.packet.work_contract.disposition,'offered');
 assert.equal(revised.packet.handoff.current_writer,null);
 assert.throws(()=>respond(revised,'accept',recipient),/Stale assignment/);
 assert.throws(()=>respond(revised,'resume',{...recipient,assignmentDigest:revisedDigest}));
 assert.throws(()=>inspectBinding({...bindingOptions,record:revised,assignmentDigest:revisedDigest}),/Manifest dependency mismatch/);
 const revisedBinding=inspectBinding({canonical:changed.canonical,options:{...options,taskIds:['T001']},record:revised,assignmentDigest:revisedDigest});
 assert.equal(revisedBinding.execution_authorized,false);
 for(const key of ['assignee','accountableHuman','authority']){
 const bad=structuredClone(changedProjection.intake);
 if(key==='assignee')bad.assignee.id='other-worker';
 if(key==='accountableHuman')bad.accountableHuman='other-owner';
 if(key==='authority')bad.authority.allowed.push('write-source');
 assert.throws(()=>reoffer(accepted,{by:'fixture-owner',assignmentDigest,note:'Forbidden change',intake:bad,review:revisedReview,workspace}));
 }
 assert.equal(JSON.stringify(record),recordBefore);
 assert.equal(git('status','--porcelain=v1','--untracked-files=all').length,0);
 const step=(r,action,by,extra={})=>respond(r,action,{by,note:'Synthetic lifecycle response',assignmentDigest:inspectCoordination(r).assignmentDigest,...extra});
 let held=step(accepted,'clarify','fixture-worker',{concernId:'scope',question:'Which evidence?',human:'fixture-lead'});
 assert.throws(()=>step(held,'resume','fixture-worker'));
 const transferIntake={...projection.intake,assignee:{kind:'hybrid',id:'fixture-team'}};
 const transferReview=reviewIntake(JSON.stringify(transferIntake),assessment);
 const transfer=r=>handoff(r,{assignmentDigest:inspectCoordination(r).assignmentDigest,by:'fixture-owner',note:'Synthetic transfer',intake:transferIntake,review:transferReview});
 assert.throws(()=>transfer(held));
 held=step(held,'answer','fixture-owner',{concernId:'scope',answer:'Use golden fixture'});
 held=step(held,'reassess','fixture-worker',{concernId:'scope',decision:'clear',responseDigest:held.packet.clarifications[0].responses.at(-1).digest});
 const transferred=transfer(held);
 const transferDigest=inspectCoordination(transferred).assignmentDigest;
 assert.notEqual(transferDigest,assignmentDigest);
 assert.equal(transferred.packet.status,'paused');
 assert.equal(transferred.packet.work_contract.disposition,'offered');
 assert.throws(()=>step(transferred,'resume','fixture-team'));
 assert.throws(()=>step(transferred,'accept','fixture-worker'));
 assert.equal(inspectBinding({...bindingOptions,record:transferred,assignmentDigest:transferDigest}).execution_authorized,false);
 const active=step(accepted,'resume','fixture-worker');
 assert.equal(inspectBinding({...bindingOptions,record:active}).execution_authorized,false);
 assert.equal(inspectCoordination(active).review,'pending');
 assert.throws(()=>step(active,'approve','fixture-worker',{evidence:'checked task'}));
 const submitted=step(active,'submit','fixture-worker',{evidence:'synthetic fixture report'});
 assert.equal(inspectCoordination(submitted).review,'submitted');
 assert.throws(()=>step(submitted,'approve','fixture-worker',{evidence:'self approval'}));
 const approved=step(submitted,'approve','fixture-reviewer',{evidence:'synthetic independent review'});
 assert.equal(step(approved,'close','fixture-reviewer',{evidence:'synthetic closure'}).packet.status,'complete');
 assert.equal(JSON.stringify(record),recordBefore);
 // Close traceability gaps using the same independent reference.
 const other=mkdtempSync(join(tmpdir(),'speckit-relocated-'));
 try{
 execFileSync('git',['clone','--no-local','--',root,join(other,'clone')],{env,stdio:'ignore'});
 assert.deepEqual(buildManifest({...options,root:join(other,'clone')}),actual);
 }finally{rmSync(other,{recursive:true,force:true});}
 for(const role of ['plan','spec','tasks']){
 const path=join(dir,role+'.md');
 for(const bytes of [fixture.files[role]+'\n',fixture.files[role].replaceAll('\n','\r\n')]){
 writeFileSync(path,bytes);const changedOptions=commit();
 assert.notEqual(buildManifest(changedOptions).sha256,actual.sha256);
 assert.throws(()=>verifyManifest(v.canonical,changedOptions),/Manifest mismatch/);
 assert.throws(()=>buildManifest(options),/Source identity mismatch/);
 restore();
 }}
 const parsed=JSON.parse(v.canonical);
 const reordered=JSON.stringify({feature_id:parsed.feature_id,...parsed});
 for(const bad of [reordered,' '.repeat(65537),v.canonical+' '])assert.throws(()=>verifyManifest(bad,options));
 for(const bad of ['t001','T01','T1234567890'])assert.throws(()=>buildManifest({...options,taskIds:[bad]}));
 for(const bad of ['# Tasks\n* [ ] T001 Unsupported syntax\n','- [ ] T001 First\n- [ ] T001 Duplicate\n']){
 writeFileSync(join(dir,'tasks.md'),bad);assert.throws(()=>buildManifest({...commit(),taskIds:['T001']}),/Missing or ambiguous task/);restore();
 }
 for(const refs of [[],['speckit-manifest:v1:sha256:bad'],['speckit-manifest:v1:sha256:'+v.sha256,'speckit-manifest:v1:sha256:'+v.sha256]]){
 const bad=structuredClone(projection.intake);bad.resources.dependencies=refs;
 const badRecord=offer(bad);
 assert.throws(()=>inspectBinding({...bindingOptions,record:badRecord,assignmentDigest:inspectCoordination(badRecord).assignmentDigest}),/Manifest dependency mismatch/);
 }
 assert.deepEqual(buildManifest(options),actual);
 const sourceAfter=git('rev-parse','HEAD').toString().trim();
 assert.equal(sourceAfter,git_revision);
 assert.equal(JSON.stringify(record),recordBefore);
 // Targeted technical-review controls.
 git('config','core.bare','true');
 assert.throws(()=>buildManifest(options));git('config','core.bare','false');
 git('config','core.ignorecase','true');
 assert.throws(()=>buildManifest(options),/Unsupported effective configuration/);git('config','--unset','core.ignorecase');
 git('config','include.path','/dev/null');
 assert.throws(()=>buildManifest(options),/Unsupported effective configuration/);git('config','--unset','include.path');
 for(const body of ['```markdown\n- [ ] T001 Fake task\n```\n','~~~\n- [ ] T001 Fake task\n~~~\n']){
 writeFileSync(join(dir,'tasks.md'),body);
 assert.throws(()=>buildManifest({...commit(),taskIds:['T001']}),/Missing or ambiguous task/);restore();
 }
 assert.deepEqual(buildManifest(options),actual);
 // TR-01a: reject unsupported physical repository layout before normal Git discovery.
 const invalidRoot=mkdtempSync(join(tmpdir(),'speckit-invalid-root-'));
 try{
 writeFileSync(join(invalidRoot,'.git'),'gitdir: '+join(root,'.git')+'\n');
 assert.throws(()=>buildManifest({...options,root:invalidRoot}),/Unsupported Git directory/);
 rmSync(join(invalidRoot,'.git'));symlinkSync(join(root,'.git'),join(invalidRoot,'.git'));
 assert.throws(()=>buildManifest({...options,root:invalidRoot}),/Unsupported Git directory/);
 }finally{rmSync(invalidRoot,{recursive:true,force:true});}
 // TR-02a: indented code is not a task; supported list indentation is 0–3 spaces.
 for(const body of ['    - [ ] T001 Code example\n','\t- [ ] T001 Code example\n']){
 writeFileSync(join(dir,'tasks.md'),body);
 assert.throws(()=>buildManifest({...commit(),taskIds:['T001']}),/Missing or ambiguous task/);restore();
 }
 for(const indent of ['',' ','  ','   ']){
 writeFileSync(join(dir,'tasks.md'),indent+'- [ ] T001 Real task\n');
 assert.equal(buildManifest({...commit(),taskIds:['T001']}).execution_authorized,false);restore();
 }
 assert.deepEqual(buildManifest(options),actual);
 console.log('TR-01a TR-02a targeted controls PASS',v.git_object_format);
 const caseChecks={
 C01:()=>assert.equal(buildManifest(options).sha256,v.sha256),
 C02:()=>assert.equal(buildManifest(options).canonical,v.canonical),
 C03:()=>{const t=mkdtempSync(join(tmpdir(),'case03-'));try{execFileSync('git',['clone','--no-local','--',root,join(t,'clone')],{env,stdio:'ignore'});assert.deepEqual(buildManifest({...options,root:join(t,'clone')}),actual);}finally{rmSync(t,{recursive:true,force:true});}},
 C04:()=>assert.throws(()=>verifyManifest(v.canonical,{...options,taskIds:['T001']}),/Manifest mismatch/),
 C05:()=>{writeFileSync(join(root,'case05-untracked'),'x');try{assert.throws(()=>buildManifest(options),/Dirty source/);}finally{rmSync(join(root,'case05-untracked'));}},
 C06:()=>assert.throws(()=>buildManifest({...options,revision:'0'.repeat(git_revision.length)}),/Source identity mismatch/),
 C07:()=>assert.throws(()=>verifyManifest(v.canonical+' ',options),/Manifest mismatch/),
 C08:()=>assert.throws(()=>buildManifest({...options,taskIds:['T999']}),/Missing or ambiguous task/),
 C09:()=>{const bad=structuredClone(projection.intake);bad.resources.dependencies=[];const r=offer(bad);assert.throws(()=>inspectBinding({...bindingOptions,record:r,assignmentDigest:inspectCoordination(r).assignmentDigest}),/Manifest dependency mismatch/);},
 C10:()=>assert.throws(()=>inspectBinding({...bindingOptions,record:tampered})),
 C11:()=>{assert.notEqual(revisedDigest,assignmentDigest);assert.equal(revised.packet.work_contract.acceptance,null);},
 C12:()=>assert.throws(()=>respond(revised,'resume',{...recipient,assignmentDigest:revisedDigest})),
 C13:()=>{const bad=structuredClone(changedProjection.intake);bad.authority.allowed.push('write-source');assert.throws(()=>reoffer(accepted,{by:'fixture-owner',assignmentDigest,note:'Forbidden',intake:bad,review:revisedReview,workspace}));},
 C14:()=>assert.equal(inspectCoordination(active).review,'pending'),
 C15:()=>assert.equal(inspectWorkIntake(intake).intake_status,'complete_for_review'),
 C16:()=>assert.equal(inspectBinding({...bindingOptions,record:active}).execution_authorized,false)
 };
 for(const [id,check] of Object.entries(caseChecks)){
 if((id==='C01'&&v.git_object_format!=='sha1')||(id==='C02'&&v.git_object_format!=='sha256'))continue;
 const sourceBefore=git('rev-parse','HEAD').toString().trim(),contractBefore=hash(JSON.stringify(record));
 check();
 const sourceAfter=git('rev-parse','HEAD').toString().trim(),contractAfter=hash(JSON.stringify(record));
 assert.equal(sourceBefore,sourceAfter);assert.equal(contractBefore,contractAfter);
 assert.equal(git('status','--porcelain=v1','--untracked-files=all').length,0);
 console.log(JSON.stringify({case:id,format:v.git_object_format,fixture_revision:git_revision,adapter_revision:execFileSync('git',['rev-parse','HEAD'],{cwd:new URL('../..',import.meta.url),encoding:'utf8'}).trim(),event_revision:process.env.GITHUB_SHA??null,expected:'case-specific assertion passes',actual:'pass',source_before:sourceBefore,source_after:sourceAfter,contract_before:contractBefore,contract_after:contractAfter,scope:id==='C06'?'static revision mismatch; concurrent mutation unqualified':id==='C16'?'offline non-authorization only':id==='C15'?'ordinary intake; full UWH regression separate':'synthetic representative case assertion'}));
 }
 console.log('TR-01 TR-02 targeted controls PASS',v.git_object_format);
 console.log('Clarification transfer and reviewer controls PASS',v.git_object_format);
 console.log('Lifecycle revision controls PASS',v.git_object_format);
 console.log('Contract binding controls PASS',v.git_object_format);
 console.log('Intake projection controls PASS',v.git_object_format);
 console.log('Gitlink and format controls PASS',v.git_object_format);
 console.log('Filesystem negative controls PASS',v.git_object_format);
 console.log('Adapter integrity controls PASS',v.git_object_format);
 console.log(v.git_object_format,git_revision,v.sha256,'PASS');
 }finally{rmSync(root,{recursive:true,force:true});}
}
