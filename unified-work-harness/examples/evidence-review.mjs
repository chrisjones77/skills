// Included fictional evidence only. Does not inspect an installation or host.
import {readFileSync} from 'node:fs';
import {parseStrict,evaluateCase,renderReport} from '../evidence-review.mjs';
const bytes=readFileSync(new URL('../evidence/tests/fixtures/AT-10.json',import.meta.url));
process.stdout.on('error',()=>{process.exitCode=3;});
process.stdout.write(renderReport(evaluateCase(parseStrict(bytes),{inputBytes:bytes}),'text'));
