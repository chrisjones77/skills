import test, {after} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawn,spawnSync,execFileSync} from 'node:child_process';import {Worker} from 'node:worker_threads';
import {parseArguments,readBounded,supervise,executeRequest,DEADLINE_MS} from '../cli.mjs';
import {loadCase,here} from './support.mjs';import {evaluateCase} from '../evaluate.mjs';import {renderReport} from '../report.mjs';import {hashRaw,LIMITS} from '../encoding.mjs';
const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url));
const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'uwh-cli-')));
after(()=>fs.rmSync(dir,{recursive:true,force:true}));
const fixture=id=>path.join(here,'fixtures',id+'.json');
const run=args=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',timeout:35000,maxBuffer:524288});
function input(name,bytes){const p=path.join(dir,name);fs.writeFileSync(p,bytes);return p;}
test('exact grammar and help do not admit alternate effects or repeated flags',()=>{
 assert.equal(parseArguments(['--help']).help,true);assert.equal(parseArguments(['evaluate','--case',fixture('AT-05')]).format,'text');
 for(const args of [[],['accept'],['evaluate'],['evaluate','--case'],['evaluate','--case',fixture('AT-05'),'--case',fixture('AT-06')],['evaluate','--case',fixture('AT-05'),'--format','xml'],['replay','--case',fixture('AT-05')],['--help','--case','x'],['evaluate','--case',fixture('AT-05'),'--output','/tmp/no'],['evaluate','--case',fixture('AT-05'),'--deadline','1'],['evaluate','--case',fixture('AT-05'),'--expected','secret']])assert.throws(()=>parseArguments(args));
 const help=run(['--help']);assert.equal(help.status,0);assert.equal(help.stderr,'');assert.match(help.stdout,/30/);assert.match(help.stdout,/synthetic/i);
});
test('valid negative assessment exits zero with exact input receipt and deterministic output',()=>{const args=['evaluate','--case',fixture('AT-05'),'--format','json'],a=run(args),b=run(args);assert.equal(a.status,0,a.stderr);assert.equal(a.stdout,b.stdout);assert.equal(a.stderr,'');const r=JSON.parse(a.stdout);assert.equal(r.input_sha256,hashRaw(fs.readFileSync(fixture('AT-05'))));assert.equal(r.criterion_results.find(x=>x.criterion_id==='correctness').effective_result,'contradicted');assert.ok(a.stdout.endsWith('\n')&&!a.stdout.endsWith('\n\n'));});
test('replay requires only saved report, keeps evaluation time and refuses upgrades',()=>{const report=renderReport(evaluateCase(loadCase('AT-15')),'json'),p=input('historical.json',report);const a=run(['replay','--report',p,'--format','json']);assert.equal(a.status,0,a.stderr);assert.equal(a.stdout,report);const altered=JSON.parse(report);altered.execution_authorized=true;const bad=run(['replay','--report',input('upgrade.json',JSON.stringify(altered))]);assert.equal(bad.status,2);assert.equal(bad.stdout,'');});
test('malformed input and sensitive canaries produce one finite diagnostic and no report',()=>{
 for(const bytes of ['{"secret":"SYNTHETIC-CREDENTIAL-CANARY"}', '{"x":1,"x":2}',Buffer.from([0xff]),' '.repeat(LIMITS.input+1)]){const r=run(['evaluate','--case',input('malformed.json',bytes),'--format','json']);assert.equal(r.status,2);assert.equal(r.stdout,'');assert.match(r.stderr,/^[a-z-]+\n$/);assert.ok(!r.stderr.includes('CANARY'));}
});
test('canonical path reader refuses relative URLs links and nonregular inputs',()=>{
 const regular=input('regular.json','{}'),linked=path.join(dir,'link.json'),hard=path.join(dir,'hard.json');fs.symlinkSync(regular,linked);fs.linkSync(regular,hard);
 const nested=path.join(dir,'nested');fs.mkdirSync(nested);const child=path.join(nested,'file.json');fs.writeFileSync(child,'{}');const parentLink=path.join(dir,'parent-link');fs.symlinkSync(nested,parentLink);
 const fifo=path.join(dir,'fifo');execFileSync('/usr/bin/mkfifo',[fifo]);
 for(const p of ['relative.json','https://synthetic.invalid/no-fetch',dir,linked,hard,path.join(parentLink,'file.json'),fifo,dir+'/nested/../nested/file.json','/dev/null']){assert.throws(()=>readBounded(p,LIMITS.input));const r=run(['evaluate','--case',p]);assert.equal(r.status,2,p);assert.equal(r.stdout,'');assert.match(r.stderr,/^[a-z-]+\n$/);}
});
test('file and parent identity changes during reads fail rather than use replaced bytes',()=>{
 const p=input('changing.json','{}');let once=false;const changed={...fs,readSync(...args){const n=fs.readSync(...args);if(!once){once=true;fs.appendFileSync(p,' ');}return n;}};assert.throws(()=>readBounded(p,LIMITS.input,changed));
 const q=input('parent-check.json','{}');let calls=0;const parent=path.dirname(q);const moved={...fs,lstatSync(name,...args){const s=fs.lstatSync(name,...args);if(name===parent&&++calls>1)return {...s,ino:s.ino+1};return s;}};assert.throws(()=>readBounded(q,LIMITS.input,moved));
});
test('input and output size failures have distinct exit classes',()=>{
 const replay=run(['replay','--report',input('large-report.json',' '.repeat(LIMITS.report+1))]);assert.equal(replay.status,2);assert.equal(replay.stdout,'');
 const c=loadCase('AT-15'),h=c.records.find(x=>x.kind==='host'&&x.key.id==='complete-host');for(let i=0;i<20;i++){const copy=structuredClone(h);copy.key.id='expanded-'+i;c.records.push(copy);}
 const request={command:'evaluate',filename:input('expanded.json',JSON.stringify(c)),format:'text'};
 assert.deepEqual(executeRequest(request),{status:3,code:'output-budget'});const over=run(['evaluate','--case',request.filename]);assert.equal(over.status,3);assert.equal(over.stdout,'');assert.equal(over.stderr,'output-budget\n');
 // Separate boundary injection tests the output phase with a deterministic oversized render.
 const forced=executeRequest({command:'evaluate',filename:fixture('AT-05'),format:'text'},{render:()=> 'x'.repeat(LIMITS.report+1)});assert.deepEqual(forced,{status:3,code:'output-budget'});
});
test('real worker deadline terminates computation without partial output',async()=>{assert.equal(DEADLINE_MS,30000);let worker;const started=performance.now();const r=await supervise({command:'evaluate',filename:fixture('AT-05'),format:'json'},{deadlineMs:75,workerFactory:()=>worker=new Worker('while(true){}',{eval:true,stdout:true,stderr:true})});assert.deepEqual(r,{status:3,code:'deadline'});assert.ok(performance.now()-started<5000);assert.equal(worker.threadId,-1);});
test('worker faults premature exit duplicate results and leaked output are withheld',async()=>{
 for(const script of ['throw Error("PRIVATE-CANARY")','process.exit(0)','const {parentPort}=require("node:worker_threads");parentPort.postMessage({status:0,output:"{}\\n"});parentPort.postMessage({status:0,output:"{}\\n"});','console.log("PRIVATE-CANARY")']){const r=await supervise({command:'evaluate',filename:fixture('AT-05'),format:'json'},{deadlineMs:1000,workerFactory:()=>new Worker(script,{eval:true,stdout:true,stderr:true})});assert.equal(r.status,3);assert.equal(r.output,undefined);assert.ok(!JSON.stringify(r).includes('PRIVATE-CANARY'));}
});

// Close the consumer end before the child writes, exercising real OS pipe errors.
function runClosed(args,closed){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[cli,...args],{stdio:['ignore','pipe','pipe'],timeout:5000});let stdout='',stderr='';
  child.on('error',reject);
  for(const name of ['stdout','stderr']){
   if(closed.includes(name)){child[name].destroy();continue;}
   child[name].setEncoding('utf8');child[name].on('data',chunk=>{if(name==='stdout')stdout+=chunk;else stderr+=chunk;if(Buffer.byteLength(stdout)+Buffer.byteLength(stderr)>524288)child.kill();});
  }
  child.on('close',(status,signal)=>resolve({status,signal,stdout,stderr}));
 });
}
test('closed stdout produces a bounded internal diagnostic and exit 3',async t=>{
 const saved=input('closed-pipe-report.json',renderReport(evaluateCase(loadCase('AT-15')),'json'));
 for(const [label,args] of [
  ['text',['evaluate','--case',fixture('AT-05'),'--format','text']],
  ['json',['evaluate','--case',fixture('AT-05'),'--format','json']],
  ['replay',['replay','--report',saved,'--format','text']],
  ['help',['--help']]
 ])await t.test(label,async()=>{const r=await runClosed(args,['stdout']);assert.equal(r.signal,null);assert.equal(r.status,3);assert.equal(r.stdout,'');assert.equal(r.stderr,'internal\n');});
});
test('closed diagnostic stream exits 3 without recursive failures',async t=>{
 for(const [label,args,closed] of [
  ['input refusal',[],['stderr']],
  ['report output failure',['evaluate','--case',fixture('AT-05')],['stdout','stderr']],
  ['help output failure',['--help'],['stdout','stderr']]
 ])await t.test(label,async()=>{const r=await runClosed(args,closed);assert.equal(r.signal,null);assert.equal(r.status,3);assert.equal(r.stdout,'');assert.equal(r.stderr,'');});
});
