// Support email: existing PublicWebsite.tsx, confirmed by owner on 2026-10-19.
// Populate only after the operator supplies and approves real public information.
export const businessInfo: {operatorName: string|null; address: string|null; supportEmail: string|null; privacyEmail: string|null; effectiveDate: string|null; supportHours: string|null} = {
 operatorName:null, address:null, supportEmail:'service@mcjcpet.com.tw', privacyEmail:null, effectiveDate:null, supportHours:null,
}
export const businessInfoBlockers = Object.entries(businessInfo).filter(([,value])=>!value).map(([key])=>key)
export const businessInfoStatus = businessInfoBlockers.length ? 'BLOCKED_BY_BUSINESS_INFO' : 'PENDING_LEGAL_REVIEW'

// Readiness includes policy and rights; having contact fields alone cannot release the site.
import { governanceBlockers } from './governance-policy'
export const websiteReleaseBlockers = [...businessInfoBlockers.map(k=>'BUSINESS_REQUIRED:'+k),...governanceBlockers()]
