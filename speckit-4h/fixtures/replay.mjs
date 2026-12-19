import {buildManifest,verifyManifest} from '../manifest.mjs';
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
 console.log('Filesystem negative controls PASS',v.git_object_format);
 console.log('Adapter integrity controls PASS',v.git_object_format);
 console.log(v.git_object_format,git_revision,v.sha256,'PASS');
 }finally{rmSync(root,{recursive:true,force:true});}
}
