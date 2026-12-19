import {boundedRead} from './manifest.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,lstatSync,realpathSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)).replace(/\/$/,'');
const hash=b=>createHash('sha256').update(b).digest('hex');
export function packageInventory(base=root){
 base=resolve(base);
 if(realpathSync(base)!==base)throw Error('Invalid package root');
 const read=name=>{
 if(!/^(speckit-4h|unified-work-harness)\/[A-Za-z0-9_-][A-Za-z0-9._/-]*$/.test(name)||name.split('/').some(p=>!p||p==='.'||p==='..'))throw Error('Invalid member path');
 let target=base;
 for(const part of name.split('/')){target=join(target,part);if(lstatSync(target).isSymbolicLink())throw Error('Linked member');}
 const st=lstatSync(target);
 if(!st.isFile()||st.nlink!==1||st.size>2*1024*1024)throw Error('Invalid package member');
 const bytes=boundedRead(target,2*1024*1024);
 if(bytes.length!==st.size||realpathSync(target)!==target)throw Error('Changed member');
 return bytes;
 };
 const files=JSON.parse(read('speckit-4h/package-files.json'));
 if(!Array.isArray(files)||files.length<12||files.length>64||new Set(files).size!==files.length||JSON.stringify(files)!==JSON.stringify([...files].sort()))throw Error('Invalid package inventory');
 const required=["speckit-4h/README.md","speckit-4h/binding.mjs","speckit-4h/fixtures/golden-v1.json","speckit-4h/fixtures/replay.mjs","speckit-4h/intake.mjs","speckit-4h/manifest.mjs","speckit-4h/package-files.json","speckit-4h/package.mjs","unified-work-harness/LICENSE","unified-work-harness/bundle.mjs","unified-work-harness/coordination.mjs","unified-work-harness/intake.mjs"];
 if(JSON.stringify(files)!==JSON.stringify(required))throw Error('Missing or unexpected package member');
 const members=files.map(path=>{const bytes=read(path);return {path,size_bytes:bytes.length,sha256:hash(bytes)};});
 const canonical=JSON.stringify({schema_version:'speckit-4h.package.v1',members});
 return {canonical,sha256:hash(canonical),members,execution_authorized:false};
}
export function verifyPackage(expected,base=root){
 const actual=packageInventory(base);
 if(actual.sha256!==expected)throw Error('Package digest mismatch');
 return actual;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(packageInventory()));
