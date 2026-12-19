import {verifyManifest} from './manifest.mjs';
import {inspectWorkIntake} from '../unified-work-harness/bundle.mjs';
const prefix='speckit-manifest:';
const check='Verify the bound Spec Kit manifest and demonstrate satisfaction of the selected requirements.';
export function projectIntake({canonical,options,intake}){
 const manifest=verifyManifest(canonical,options);
 if(inspectWorkIntake(intake).intake_status!=='complete_for_review')throw Error('Intake held');
 const proposed=structuredClone(intake);
 const deps=proposed.resources.dependencies;
 if(deps.some(d=>d.trim().toLowerCase().startsWith(prefix)))throw Error('Existing manifest reference; explicit revision required');
 deps.push(prefix+'v1:sha256:'+manifest.sha256);
 if(!proposed.acceptance.checks.includes(check))proposed.acceptance.checks.push(check);
 const inspection=inspectWorkIntake(proposed);
 if(inspection.intake_status!=='complete_for_review')throw Error('Projected intake held');
 return {intake:proposed,manifest_sha256:manifest.sha256,inspection,execution_authorized:false};
}
