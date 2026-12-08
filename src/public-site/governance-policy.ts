// Legal/operator values remain null until approved. No inferred retention period.
export interface GovernancePolicy {
 approvedPolicyId:string|null; approvedBy:string|null;
 retentionDays:{provider:number|null;claim:number|null;report:number|null;lostPet:number|null;sighting:number|null;audit:number|null;backup:number|null};
 backup:{owner:string|null;rpoHours:number|null;rtoHours:number|null;lastRestoreDrill:string|null};
 legalReviewed:boolean;assetRightsVerified:boolean;
}
export const governancePolicy:GovernancePolicy={
 approvedPolicyId:null,approvedBy:null,
 retentionDays:{provider:null,claim:null,report:null,lostPet:null,sighting:null,audit:null,backup:null},
 backup:{owner:null,rpoHours:null,rtoHours:null,lastRestoreDrill:null},
 legalReviewed:false,assetRightsVerified:false,
}
export function governanceBlockers(p:GovernancePolicy=governancePolicy){
 const blockers:string[]=[];
 if(!p.approvedPolicyId?.trim()||!p.approvedBy?.trim())blockers.push('POLICY_APPROVAL_REQUIRED');
 for(const [key,value] of Object.entries(p.retentionDays))if(value===null||!Number.isSafeInteger(value)||value<1)blockers.push('RETENTION_REQUIRED:'+key);
 if(!p.backup.owner?.trim())blockers.push('BACKUP_OWNER_REQUIRED');
 for(const key of ['rpoHours','rtoHours'] as const){const v=p.backup[key];if(v===null||!Number.isFinite(v)||v<=0)blockers.push('BACKUP_TARGET_REQUIRED:'+key)}
 if(!p.backup.lastRestoreDrill||!Number.isFinite(Date.parse(p.backup.lastRestoreDrill))||Date.parse(p.backup.lastRestoreDrill)>Date.now())blockers.push('RESTORE_DRILL_REQUIRED');
 if(!p.legalReviewed)blockers.push('LEGAL_REVIEW_REQUIRED');if(!p.assetRightsVerified)blockers.push('ASSET_RIGHTS_REQUIRED');
 return blockers;
}
/** A proposal only: no deletion is executed. Hold wins over expiry. */
export function retentionDecision(kind:keyof GovernancePolicy['retentionDays'],closedAt:string|null,legalHold:boolean,p:GovernancePolicy=governancePolicy,now=Date.now()):'blocked'|'hold'|'keep'|'eligible-for-reviewed-deletion'{
 if(legalHold)return 'hold';if(governanceBlockers(p).length)return 'blocked';
 if(!closedAt)return 'keep';const start=Date.parse(closedAt);if(!Number.isFinite(start)||start>now)return 'blocked';
 return now-start>=(p.retentionDays[kind] as number)*86400000?'eligible-for-reviewed-deletion':'keep';
}
