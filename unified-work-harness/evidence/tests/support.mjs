// Fictional test data only. No native imports or installed-package access.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const here=path.dirname(fileURLToPath(import.meta.url));
import assert from 'node:assert/strict';
import {check,parseStrict,hashRecord} from '../encoding.mjs';
export const loadCase=id=>parseStrict(fs.readFileSync(new URL('./fixtures/'+id+'.json',import.meta.url)));
export const loadExpected=id=>parseStrict(fs.readFileSync(new URL('./expected/'+id+'.json',import.meta.url)));
export function assertEvidenceExpected(report,expected){
 assert.equal(report.case_id,expected.case_id);assert.equal(report.execution_authorized,false);assert.equal(report.human_acceptance,'not_established');
 for(const [id,result] of Object.entries(expected.criteria)){const row=report.criterion_results.find(x=>x.criterion_id===id);assert.ok(row,id);assert.equal(row.effective_result,result,id);assert.equal(row.recorded_result,expected.recorded_results,id+' recorded');}
 assert.equal(report.coverage.terminal_complete,expected.terminal_complete);
}
// Rebind fictional exact references after a deliberate input mutation, so a
// test reaches its semantic gate instead of failing an unrelated stale hash.
export function editRecord(c,record,mutate){
 const pending=[[record,hashRecord(record)]];mutate(record);
 for(let round=0;pending.length;round++){
  check(round<128);const [target,oldHash]=pending.shift(),newHash=hashRecord(target);if(oldHash===newHash)continue;
  const changed=[];function replace(x){if(!x||typeof x!=='object')return;if(x.sha256===oldHash&&x.kind===target.kind&&x.namespace===target.key.namespace&&x.id===target.key.id&&x.revision===target.revision)x.sha256=newHash;else for(const v of Object.values(x))replace(v);}
  for(const r of c.records){if(r===target)continue;const before=hashRecord(r);replace(r);if(before!==hashRecord(r))changed.push([r,before]);}
  for(const key of ['deliveries','required_observations','comparison'])replace(c[key]);pending.push(...changed);
 }
 return record;
}
