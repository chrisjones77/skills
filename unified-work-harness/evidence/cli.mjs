import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {AssuranceError,check,parseStrict,LIMITS} from './encoding.mjs';
import {evaluateCase,validateCase} from './evaluate.mjs';
import {validateReport,renderReport} from './report.mjs';
export const DEADLINE_MS=30000;
const SELF=new URL('./cli.mjs',import.meta.url);
const INPUT_CODES=new Set(['invalid','size','depth','encoding','number','duplicate-key','mismatch']);
const FAILURE_CODES=new Set([...INPUT_CODES,'unusable-input','output-budget','deadline','internal']);
const failure=(status,code)=>({status,code});
export function parseArguments(args){
 if(args.length===1&&args[0]==='--help')return {help:true};
 const [command,...flags]=args;check(['evaluate','replay'].includes(command));const inputFlag=command==='evaluate'?'--case':'--report';
 const values=new Map();for(let i=0;i<flags.length;i+=2){check([inputFlag,'--format'].includes(flags[i])&&!values.has(flags[i])&&typeof flags[i+1]==='string'&&!flags[i+1].startsWith('--'));values.set(flags[i],flags[i+1]);}
 check(values.has(inputFlag));const format=values.get('--format')??'text';check(['json','text'].includes(format));return {command,filename:values.get(inputFlag),format};
}
// Test-only dependency injection is not exposed through arguments, input or environment.
export function readBounded(filename,max,io=fs){
 check(typeof filename==='string'&&path.isAbsolute(filename)&&path.normalize(filename)===filename&&!filename.includes('\0'));
 const parents=[];let current=path.parse(filename).root;
 const parts=filename.slice(current.length).split('/');
 for(let i=0;i<parts.length;i++){const stat=io.lstatSync(current);check(stat.isDirectory()&&!stat.isSymbolicLink());parents.push({name:current,dev:stat.dev,ino:stat.ino});current=path.join(current,parts[i]);}
 const before=io.lstatSync(filename);check(before.isFile()&&!before.isSymbolicLink()&&before.nlink===1);check(before.size<=max,'size');
 const fd=io.openSync(filename,io.constants.O_RDONLY|io.constants.O_NOFOLLOW|io.constants.O_NONBLOCK);
 try{
  const a=io.fstatSync(fd);check(a.isFile()&&a.dev===before.dev&&a.ino===before.ino&&a.nlink===1&&a.size===before.size);check(a.size<=max,'size');
  const bytes=Buffer.alloc(max+1);let n=0;while(n<bytes.length){const got=io.readSync(fd,bytes,n,bytes.length-n,null);if(!got)break;n+=got;}
  const b=io.fstatSync(fd),after=io.lstatSync(filename);check(n<=max,'size');check(n===a.size&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs&&b.nlink===1&&after.isFile()&&!after.isSymbolicLink()&&after.dev===b.dev&&after.ino===b.ino&&after.size===b.size&&after.nlink===1&&after.mtimeMs===b.mtimeMs&&after.ctimeMs===b.ctimeMs);
  for(const p of parents){const s=io.lstatSync(p.name);check(s.isDirectory()&&!s.isSymbolicLink()&&s.dev===p.dev&&s.ino===p.ino);}
  return bytes.subarray(0,n);
 }finally{io.closeSync(fd);}
}
export function executeRequest(request,{read=readBounded,render=renderReport}={}){
 let stage='input';
 try{
  check(request&&Object.keys(request).length===3&&['evaluate','replay'].includes(request.command)&&['json','text'].includes(request.format));
  const bytes=read(request.filename,request.command==='evaluate'?LIMITS.input:LIMITS.report);
  const input=parseStrict(bytes,{maxBytes:request.command==='evaluate'?LIMITS.input:LIMITS.report});
  if(request.command==='evaluate')validateCase(input);else validateReport(input);
  stage='compute';const report=request.command==='evaluate'?evaluateCase(input,{inputBytes:bytes}):input;
  stage='output';const output=render(report,request.format);check(typeof output==='string'&&Buffer.byteLength(output)<=LIMITS.report,'size');return {status:0,output};
 }catch(error){
  if(stage==='input')return failure(2,error instanceof AssuranceError&&INPUT_CODES.has(error.code)?error.code:'unusable-input');
  return failure(3,error instanceof AssuranceError&&error.code==='size'?'output-budget':'internal');
 }
}
export function supervise(request,{deadlineMs=DEADLINE_MS,workerFactory=options=>new Worker(SELF,options)}={}){
 const start=performance.now();
 return new Promise(resolve=>{
  let worker,timer,result=null,messages=0,settled=false;
  const finish=async value=>{if(settled)return;settled=true;clearTimeout(timer);if(worker)try{await worker.terminate();}catch{}resolve(value);};
  timer=setTimeout(()=>finish(failure(3,'deadline')),deadlineMs);
  try{
   worker=workerFactory({workerData:{uwhAssuranceRequest:request},stdout:true,stderr:true});
   for(const stream of [worker.stdout,worker.stderr])stream.on('data',()=>finish(failure(3,'internal')));
   worker.on('message',message=>{
    messages++;if(messages!==1||!message||!Number.isInteger(message.status)){finish(failure(3,'internal'));return;}
    if(message.status===0){if(Object.keys(message).length!==2||typeof message.output!=='string'||Buffer.byteLength(message.output)>LIMITS.report){finish(failure(3,'internal'));return;}}
    else if(![2,3].includes(message.status)||Object.keys(message).length!==2||!FAILURE_CODES.has(message.code)){finish(failure(3,'internal'));return;}
    result=message;
   });
   worker.on('error',()=>finish(failure(3,'internal')));
   worker.on('exit',code=>finish(performance.now()-start>=deadlineMs?failure(3,'deadline'):code===0&&messages===1&&result?result:failure(3,'internal')));
  }catch{finish(failure(3,'internal'));}
 });
}
const HELP='Synthetic assurance CLI (read-only digital shadow; no execution authority).\nUsage: evaluate --case ABSOLUTE_FILE [--format json|text]\n       replay --report ABSOLUTE_FILE [--format json|text]\nInput: 1 MiB case / 256 KiB report. Output: 256 KiB. Deadline: 30 seconds.\nNo stdin, URL, output file, provider, retry, accept or installation options.\n';
function writeTerminal(stream,text){
 return new Promise(resolve=>{try{stream.write(text,error=>resolve(!error));}catch{resolve(false);}});
}
async function main(){
 // A write callback does not suppress the stream's subsequent error event.
 // Retain both handlers until process exit, including when diagnostics fail.
 for(const stream of [process.stdout,process.stderr])stream.on('error',()=>{process.exitCode=3;});
 const diagnose=async(code,status)=>{process.exitCode=status;if(!await writeTerminal(process.stderr,code+'\n'))process.exitCode=3;};
 let request;try{request=parseArguments(process.argv.slice(2));}catch{await diagnose('invalid',2);return;}
 const result=request.help?{status:0,output:HELP}:await supervise(request);
 if(result.status!==0){await diagnose(result.code,result.status);return;}
 process.exitCode=0;
 if(!await writeTerminal(process.stdout,result.output))await diagnose('internal',3);
}
if(!isMainThread&&workerData?.uwhAssuranceRequest){parentPort.postMessage(executeRequest(workerData.uwhAssuranceRequest));}
else if(isMainThread&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(SELF)){await main();}
