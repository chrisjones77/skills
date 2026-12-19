import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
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
 console.log(v.git_object_format,git_revision,v.sha256,'PASS');
 }finally{rmSync(root,{recursive:true,force:true});}
}
