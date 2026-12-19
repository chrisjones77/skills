import {verifyManifest} from './manifest.mjs';
import {inspectCoordination} from '../unified-work-harness/coordination.mjs';
import {verifyIntakeForOffer} from '../unified-work-harness/intake.mjs';
import {sha256} from '../unified-work-harness/bundle.mjs';
import {resolve} from 'node:path';
export function inspectBinding({canonical,options,record,assignmentDigest}){
 const manifest=verifyManifest(canonical,options);
 const inspected=inspectCoordination(record);
 if(inspected.assignmentDigest!==assignmentDigest)throw Error('Stale assignment');
 const intake=record.intake;
 const refs=intake.resources.dependencies.filter(d=>d.trim().toLowerCase().startsWith('speckit-manifest:'));
 if(refs.length!==1||refs[0]!=='speckit-manifest:v1:sha256:'+manifest.sha256)throw Error('Manifest dependency mismatch');
 if(!intake.acceptance.checks.includes('Verify the bound Spec Kit manifest and demonstrate satisfaction of the selected requirements.'))throw Error('Missing manifest acceptance check');
 const workspace=record.packet.workspace;
 if(workspace.root!==resolve(options.root)||workspace.revision!==options.revision||workspace.status_digest!==sha256(''))throw Error('Workspace binding mismatch');
 const review=verifyIntakeForOffer(JSON.stringify(intake),record.review,{recipient:intake.assignee.id,assigner:intake.accountableHuman,reviewer:intake.acceptance.reviewer,outcome:intake.outcome});
 return {manifest_sha256:manifest.sha256,assignment_digest:assignmentDigest,intake_sha256:review.intake_sha256,review_sha256:review.review_sha256,contract_status:record.packet.status,recipient_disposition:record.packet.work_contract.disposition,review_status:inspected.review,execution_authorized:false};
}
