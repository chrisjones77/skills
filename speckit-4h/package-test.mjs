import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,copyFileSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {packageInventory,verifyPackage} from './package.mjs';
import {packageInventory as uwhInventory} from '../unified-work-harness/package.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const original=packageInventory();
assert.equal(original.members.length,12);
assert.deepEqual(packageInventory(),original);
const baseline=execFileSync('git',['diff','--exit-code','65d691c77022202cf139e86a1a9868580a3eec60','HEAD','--','unified-work-harness'],{cwd:root});
assert.equal(baseline.length,0);
const uwh=uwhInventory();
const temp=mkdtempSync(join(tmpdir(),'speckit-package-'));
try{
 for(const member of original.members){
 const dest=join(temp,member.path);mkdirSync(dirname(dest),{recursive:true});copyFileSync(join(root,member.path),dest);
 }
 assert.deepEqual(verifyPackage(original.sha256,temp),original);
 // Replay from a self-contained distribution. Establish its own Git identity for evidence.
 const git=(...args)=>execFileSync('git',args,{cwd:temp,stdio:'ignore'});
 git('init','--initial-branch=main','--template=');
 git('add','--all');
 git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false','commit','-m','Package fixture');
 const log=execFileSync(process.execPath,[join(temp,'speckit-4h/fixtures/replay.mjs')],{cwd:temp,encoding:'utf8',maxBuffer:4*1024*1024});
 assert.match(log,/Clarification transfer and reviewer controls PASS sha1/);
 assert.match(log,/Clarification transfer and reviewer controls PASS sha256/);
 const records=log.split('\n').filter(l=>l.startsWith('{"case":')).map(JSON.parse);
 assert.equal(records.length,30);
 assert.ok(records.every(r=>r.actual==='pass'&&r.source_before===r.source_after&&r.contract_before===r.contract_after));
 const target=join(temp,'speckit-4h/manifest.mjs'),bytes=readFileSync(target);
 writeFileSync(target,Buffer.concat([bytes,Buffer.from('\n')]));
 assert.throws(()=>verifyPackage(original.sha256,temp),/Package digest mismatch/);
 writeFileSync(target,bytes);
 assert.deepEqual(verifyPackage(original.sha256,temp),original);
 const listPath=join(temp,'speckit-4h/package-files.json'),listBytes=readFileSync(listPath);
 const list=JSON.parse(listBytes);list.splice(list.indexOf('unified-work-harness/intake.mjs'),1,'unified-work-harness/extra.mjs');list.sort();
 writeFileSync(join(temp,'unified-work-harness/extra.mjs'),'synthetic');
 writeFileSync(listPath,JSON.stringify(list));
 assert.throws(()=>packageInventory(temp),/Missing or unexpected package member/);
 writeFileSync(listPath,listBytes);rmSync(join(temp,'unified-work-harness/extra.mjs'));
 assert.deepEqual(verifyPackage(original.sha256,temp),original);
 rmSync(target);assert.throws(()=>verifyPackage(original.sha256,temp));
 console.log(JSON.stringify({package_sha256:original.sha256,members:original.members,uwh_source_sha256:uwh.sourceSha256,isolated_records:records.length,execution_authorized:false}));
 console.log('Package qualification PASS');
}finally{rmSync(temp,{recursive:true,force:true});}
