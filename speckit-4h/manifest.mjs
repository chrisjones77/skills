import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,lstatSync,realpathSync,openSync,closeSync,fstatSync,readSync,constants} from 'node:fs';
import {resolve,join} from 'node:path';
const hash=b=>createHash('sha256').update(b).digest('hex');
const roles=['plan','spec','tasks'];
const limit=4*1024*1024;
function need(ok,msg){if(!ok)throw Error(msg);}
export function boundedRead(path,limit){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW|constants.O_NOCTTY);
 try{const a=fstatSync(fd,{bigint:true});need(a.isFile()&&a.nlink===1n&&a.size<=BigInt(limit),'Unsupported artifact');const buf=Buffer.alloc(Number(a.size)+1);let n=0;while(n<buf.length){const k=readSync(fd,buf,n,buf.length-n,n);if(!k)break;n+=k;}const z=fstatSync(fd,{bigint:true}),e=lstatSync(path,{bigint:true});need(BigInt(n)===a.size&&z.size===a.size&&z.ctimeNs===a.ctimeNs&&e.dev===a.dev&&e.ino===a.ino&&realpathSync(path)===path,'Artifact changed');return buf.subarray(0,n);}finally{closeSync(fd);}
}
export function buildManifest({root,featureId,revision,objectFormat,taskIds}){
 need(typeof featureId==='string'&&featureId.length<=128&&/^[0-9]{3,}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(featureId),'Invalid feature');
 need(['sha1','sha256'].includes(objectFormat)&&typeof revision==='string'&&new RegExp('^[a-f0-9]{'+(objectFormat==='sha1'?40:64)+'}$').test(revision),'Invalid revision');
 need(Array.isArray(taskIds)&&taskIds.length>=1&&taskIds.length<=256&&taskIds.every(t=>typeof t==='string'&&/^T[0-9]{3,9}$/.test(t))&&new Set(taskIds).size===taskIds.length,'Invalid tasks');
 root=resolve(root);need(realpathSync(root)===root,'Noncanonical root');
 const env={PATH:process.env.PATH,HOME:root,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_NO_LAZY_FETCH:'1',LC_ALL:'C'};
 const git=(...args)=>execFileSync('git',['-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null',...args],{cwd:root,env,maxBuffer:16*1024*1024,stdio:['ignore','pipe','pipe']});
 need(lstatSync(join(root,'.git')).isDirectory()&&!lstatSync(join(root,'.git')).isSymbolicLink(),'Unsupported Git directory');
 need(!readdirSync(join(root,'.git')).some(n=>['config.worktree','commondir','shallow'].includes(n)),'Unsupported Git metadata');
 need(lstatSync(join(root,'.git','config')).isFile()&&!lstatSync(join(root,'.git','config')).isSymbolicLink(),'Unsupported Git config file');
 const config=execFileSync('git',['config','--file',join(root,'.git','config'),'--no-includes','--null','--list'],{cwd:root,env,stdio:['ignore','pipe','pipe']}).toString().split('\0').filter(Boolean);
 const seen=new Set();
 for(const item of config){
 const i=item.indexOf('\n'),k=item.slice(0,i),v=item.slice(i+1);
 const allowed={ 'core.repositoryformatversion':/^[01]$/, 'core.filemode':/^(true|false)$/, 'core.bare':/^false$/, 'core.logallrefupdates':/^true$/, 'core.ignorecase':/^false$/, 'core.precomposeunicode':/^(true|false)$/, 'extensions.objectformat':/^sha256$/, 'remote.origin.url':/^[^\r\n]+$/, 'remote.origin.fetch':/^\+refs\/heads\/\*:refs\/remotes\/origin\/\*$/, 'branch.main.remote':/^origin$/, 'branch.main.merge':/^refs\/heads\/main$/ };
 need(i>0&&Object.hasOwn(allowed,k)&&allowed[k].test(v)&&!seen.has(k),'Unsupported effective configuration');seen.add(k);
 }
 need(git('rev-parse','--show-toplevel').toString().trim()===root,'Wrong root');
 function snapshot(){
 need(git('rev-parse','--show-object-format').toString().trim()===objectFormat&&git('rev-parse','HEAD').toString().trim()===revision&&git('cat-file','-t',revision).toString().trim()==='commit','Source identity mismatch');
 need(git('ls-files','--stage','-z').toString().split('\0').filter(Boolean).every(x=>/^100(644|755) |^120000 /.test(x)),'Unsupported index entry');
 need(git('status','--porcelain=v1','--untracked-files=all','--ignore-submodules=none').length===0,'Dirty source');
 need(git('ls-files','-v','-z').toString().split('\0').filter(Boolean).every(x=>x.startsWith('H ')),'Unsupported index flags');
 }
 snapshot();
 let tasks;
 const artifacts=roles.map(role=>{
 const path='specs/'+featureId+'/'+role+'.md';
 let current=root;
 for(const part of path.split('/')){need(readDirExact(current,part),'Ambiguous path');current=join(current,part);need(!lstatSync(current).isSymbolicLink(),'Symlink');}
 const stat=lstatSync(current);need(stat.isFile()&&stat.nlink===1&&stat.size<=limit,'Unsupported artifact');
 const entry=git('ls-tree','-z',revision,'--',path).toString();
 need(/^100(644|755) blob [a-f0-9]+\t/.test(entry)&&entry.endsWith('\t'+path+'\0'),'Not a regular tracked artifact');
 const bytes=boundedRead(current,limit);need(bytes.length<=limit&&bytes.equals(git('show',revision+':'+path)),'Artifact mismatch');
 if(role==='tasks')tasks=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 return {role,path,size_bytes:bytes.length,sha256:hash(bytes)};
 });
 const counts=new Map();
 let fence=null;
 for(const line of tasks.split(/\r?\n/)){const f=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);if(f){if(!fence)fence=f[1];else if(f[1][0]===fence[0]&&f[1].length>=fence.length&&!f[2].trim())fence=null;continue;}if(fence)continue;const m=/^ {0,3}- \[[ xX]\] (T[0-9]{3,9})(?=[ \t]|$)/.exec(line);if(m)counts.set(m[1],(counts.get(m[1])??0)+1);}
 need(!fence,'Unclosed task fence');
 need(taskIds.every(t=>counts.get(t)===1),'Missing or ambiguous task');
 snapshot();
 for(const a of artifacts)need(hash(boundedRead(join(root,a.path),limit))===a.sha256,'Artifact changed');
 const manifest={schema_version:'speckit-artifact-manifest.v1',feature_id:featureId,git_object_format:objectFormat,git_revision:revision,artifacts,selected_task_ids:[...taskIds].sort()};
 const canonical=JSON.stringify(manifest);
 return {canonical,sha256:hash(canonical),execution_authorized:false};
}
import {readdirSync} from 'node:fs';
function readDirExact(dir,part){const matches=readdirSync(dir).filter(n=>n.toLowerCase()===part.toLowerCase());return matches.length===1&&matches[0]===part;}
export function verifyManifest(canonical,options){
 need(typeof canonical==='string'&&Buffer.byteLength(canonical)<=65536,'Invalid manifest size');
 const actual=buildManifest(options);
 need(actual.canonical===canonical,'Manifest mismatch');
 return actual;
}
