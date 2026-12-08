import type { Kind } from './service';
const common = ['id', 'created_at', 'updated_at', 'version'];
const fields: Record<Kind, string[]> = {
    merchant: ['legal_name', 'display_name', 'business_type', 'tax_id', 'company_no', 'description', 'logo_url', 'cover_url', 'website_url', 'line_url', 'country_code', 'admin1', 'admin2', 'locality', 'address', 'postal_code', 'latitude', 'longitude', 'contact_name', 'contact_phone', 'contact_email', 'verification_status', 'verified_at', 'approved_at'],
    product: ['merchant_id', 'title', 'subtitle', 'description', 'claims', 'category', 'price_display', 'currency', 'image_url', 'video_id', 'order_index', 'status', 'enabled'],
    campaign: ['merchant_id', 'campaign_name', 'placement', 'title', 'subtitle', 'claims', 'image_url', 'target_url', 'locale', 'country_code', 'start_at', 'end_at', 'budget_display', 'price_ref', 'payment_status', 'review_status', 'schedule_status', 'active_status'],
};
function pick(row: Record<string, unknown>, keys: string[]) { return Object.fromEntries(keys.filter(k => Object.hasOwn(row, k)).map(k => [k, row[k]])); }
export function privateSerializer(kind: Kind, row: Record<string, unknown>) { return pick(row, [...common, ...fields[kind]]); }
export function adminSerializer(kind: Kind, row: Record<string, unknown>) { return pick(row, [...common, ...fields[kind], ...(kind === 'merchant' ? ['owner_account_id', 'rejected_reason', 'suspended_reason'] : [])]); }
// Public routes intentionally use the separate explicit-column SQL views, never these serializers.
