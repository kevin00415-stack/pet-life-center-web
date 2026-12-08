/** Server-only service. HTTP principals are obtained exclusively through auth.ts. */
export type Value = string | number | null;
export interface Result<T = Record<string, unknown>> {
    results: T[];
    meta: {
        changes: number;
    };
}
export interface Statement {
    bind(...values: Value[]): Statement;
    first<T>(): Promise<T | null>;
    all<T>(): Promise<{
        results: T[];
    }>;
    run(): Promise<Result>;
}
export interface Database {
    prepare(sql: string): Statement;
    batch(statements: Statement[]): Promise<Result[]>;
}
export interface Principal {
    userId: string;
}
export type Kind = 'merchant' | 'product' | 'campaign';
export type Data = Record<string, Value>;
type Row = Record<string, any>;
const tables = { merchant: 'merchants', product: 'merchant_products', campaign: 'ad_campaigns' } as const;
const statuses = { merchant: 'verification_status', product: 'status', campaign: 'review_status' } as const;
const fields = {
    merchant: ['legal_name', 'display_name', 'business_type', 'tax_id', 'company_no', 'description', 'logo_url', 'cover_url', 'website_url', 'line_url', 'country_code', 'admin1', 'admin2', 'locality', 'address', 'postal_code', 'latitude', 'longitude', 'contact_name', 'contact_phone', 'contact_email'],
    product: ['title', 'subtitle', 'description', 'claims', 'category', 'price_display', 'currency', 'image_url', 'video_id', 'order_index'],
    campaign: ['campaign_name', 'placement', 'title', 'subtitle', 'claims', 'image_url', 'target_url', 'locale', 'country_code', 'start_at', 'end_at', 'budget_display', 'price_ref'],
} as const;
const required = { merchant: ['legal_name', 'display_name', 'business_type', 'country_code'], product: ['title', 'category', 'image_url'], campaign: ['campaign_name', 'placement', 'title', 'image_url', 'target_url', 'locale', 'country_code', 'start_at', 'end_at'] };
const placements = ['home_hero', 'home_featured', 'products_featured', 'video_featured'];
const linkTypes = ['shopee', 'official_store', 'line', 'external_checkout', 'platform_checkout', 'other'];
export function safeUrl(value: string, type: string): string {
    if (typeof value !== 'string' || value.length > 2048 || /[\s\\]/.test(value))
        throw Error('invalid_url');
    let url: URL;
    try {
        url = new URL(value);
    }
    catch {
        throw Error('invalid_url');
    }
    const host = url.hostname.toLowerCase();
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port || !host.includes('.') || host.endsWith('.') || /[:\[\]]/.test(host) || /^[0-9.]+$/.test(host) || /(^|\.)(localhost|local|internal)$/.test(host))
        throw Error('invalid_url');
    const allowed: Record<string, string[]> = { shopee: ['shopee.tw', 'shopee.com', 'shopee.sg', 'shopee.com.my', 'shopee.jp'], line: ['line.me', 'lin.ee'] };
    if (allowed[type] && !allowed[type].includes(host))
        throw Error('url_host_not_allowed');
    return url.href;
}
function validate(kind: Kind, input: Data, full = false): Data {
    if (!input || typeof input !== 'object' || Array.isArray(input))
        throw Error('invalid_input');
    const output: Data = {};
    for (const [key, value] of Object.entries(input)) {
        if (!(fields[kind] as readonly string[]).includes(key))
            throw Error('unknown_field');
        if (value !== null && !['string', 'number'].includes(typeof value))
            throw Error('invalid_field');
        if (typeof value === 'string' && (value.length > 8000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)))
            throw Error('invalid_field');
        const numeric = ['latitude', 'longitude', 'start_at', 'end_at', 'order_index'].includes(key);
        if (value !== null && (numeric ? typeof value !== 'number' || !Number.isFinite(value) : typeof value !== 'string'))
            throw Error('invalid_type');
        if (['start_at', 'end_at', 'order_index'].includes(key) && (!Number.isSafeInteger(value) || Number(value) < 0))
            throw Error('invalid_integer');
        if (key === 'latitude' && value !== null && Math.abs(Number(value)) > 90 || key === 'longitude' && value !== null && Math.abs(Number(value)) > 180)
            throw Error('invalid_coordinates');
        if ((key.endsWith('_url')) && value !== null)
            output[key] = safeUrl(String(value), key === 'line_url' ? 'line' : 'other');
        else
            output[key] = value;
        if (key === 'country_code' && !/^[A-Z]{2}$/.test(String(value)))
            throw Error('invalid_country');
        if (key === 'currency' && value !== null && !/^[A-Z]{3}$/.test(String(value)))
            throw Error('invalid_currency');
        if (key === 'placement' && !placements.includes(String(value)))
            throw Error('invalid_placement');
        if (key === 'locale' && !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(String(value)))
            throw Error('invalid_locale');
        if (required[kind].includes(key) && (value === null || typeof value === 'string' && !value.trim()))
            throw Error('required_field');
    }
    if (full && required[kind].some(k => output[k] === undefined))
        throw Error('required_field');
    if (output.start_at !== undefined && output.end_at !== undefined && Number(output.end_at) <= Number(output.start_at))
        throw Error('invalid_schedule');
    return output;
}
export interface PaymentStatusContract {
    markPaymentStatus(campaignId: string, status: 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded'): Promise<void>;
}
export class MerchantService implements PaymentStatusContract {
    constructor(private db: Database, private principal: Principal | null = null, private previewPaymentSimulation = false) { }
    private statement(query: string, values: Value[] = []) { return this.db.prepare(query).bind(...values); }
    private async actor(admin = false): Promise<Row> {
        if (!this.principal?.userId)
            throw Error('unauthenticated');
        const actor = await this.statement('SELECT id,role,status FROM merchant_accounts WHERE auth_user_id=?', [this.principal.userId]).first<Row>();
        if (!actor || ['suspended', 'rejected'].includes(actor.status) || admin && (actor.role !== 'admin' || actor.status !== 'approved') || !admin && actor.role !== 'merchant')
            throw Error('forbidden');
        return actor;
    }
    private async owned(kind: Kind, id: string, actor: Row) {
        const table = tables[kind];
        const row = await this.statement(kind === 'merchant' ? 'SELECT * FROM merchants WHERE id=? AND owner_account_id=?' : 'SELECT t.* FROM ' + table + ' t JOIN merchants m ON m.id=t.merchant_id WHERE t.id=? AND m.owner_account_id=?', [id, actor.id]).first<Row>();
        if (!row)
            throw Error('not_found');
        if (row[statuses[kind]] === 'suspended' || row[statuses[kind]] === 'archived')
            throw Error('entity_locked');
        if (kind !== 'merchant') {
            const m = await this.statement('SELECT verification_status FROM merchants WHERE id=?', [row.merchant_id]).first<Row>();
            if (m?.verification_status === 'suspended')
                throw Error('entity_locked');
        }
        return row;
    }
    private audit(actor: Row, action: string, kind: string, id: string, conditional = true) {
        return this.statement('INSERT INTO merchant_audit_logs(id,actor_type,actor_id,action,entity_type,entity_id) SELECT ?,?,?,?,?,?' + (conditional ? ' WHERE changes()>0' : ''), [crypto.randomUUID(), actor.role, actor.id, action, kind, id]);
    }
    private authPredicate(actor: Row): string { return actor.role === 'admin' ? "EXISTS(SELECT 1 FROM merchant_accounts WHERE id=? AND role='admin' AND status='approved')" : "EXISTS(SELECT 1 FROM merchant_accounts WHERE id=? AND role='merchant' AND status NOT IN ('suspended','rejected'))"; }
    private async mutate(kind: Kind, row: Row, actor: Row, data: Data, action: string, review?: {
        decision: string;
        reason: string;
        notes: string | null;
    }) {
        const table = tables[kind], keys = Object.keys(data);
        const access = actor.role === 'admin' ? '' : kind === 'merchant' ? ' AND owner_account_id=?' : " AND merchant_id IN (SELECT id FROM merchants WHERE owner_account_id=? AND verification_status!='suspended')";
        const values: Value[] = [...Object.values(data), row.id, row.version, actor.id, ...(actor.role === 'admin' ? [] : [actor.id])];
        const statements = [this.statement('UPDATE ' + table + ' SET ' + keys.map(k => k + '=?').join(',') + ',version=version+1,updated_at=unixepoch() WHERE id=? AND version=? AND ' + this.authPredicate(actor) + access + ' RETURNING id', values)];
        if (review) {
            const rt = { merchant: 'merchant_reviews', product: 'product_reviews', campaign: 'ad_reviews' }[kind], fk = { merchant: 'merchant_id', product: 'product_id', campaign: 'campaign_id' }[kind];
            statements.push(this.statement('INSERT INTO ' + rt + '(id,' + fk + ',reviewer_id,decision,reason,notes,reviewed_at) SELECT ?,?,?,?,?,?,unixepoch() WHERE changes()>0', [crypto.randomUUID(), row.id, actor.id, review.decision, review.reason, review.notes]));
        }
        statements.push(this.audit(actor, action, kind, row.id));
        if (kind === 'merchant' && review?.decision === 'approved')
            statements.push(this.statement("UPDATE merchant_accounts SET status='approved',updated_at=unixepoch(),version=version+1 WHERE id=? AND status IN ('pending','under_review') AND EXISTS(SELECT 1 FROM merchants WHERE id=? AND version=? AND verification_status='approved')", [row.owner_account_id, row.id, row.version + 1]));
        const results = await this.db.batch(statements);
        if (!results[0].results.length)
            throw Error('conflict_or_forbidden');
    }
    async createMerchantApplication(input: Data) { const actor = await this.actor(); return this.insert('merchant', actor, validate('merchant', input, true), { owner_account_id: actor.id }); }
    private async insert(kind: Kind, actor: Row, data: Data, parent: Data) {
        const id = crypto.randomUUID(), all = { id, ...parent, ...data }, keys = Object.keys(all);
        const parentCheck = kind === 'merchant' ? ' AND NOT EXISTS(SELECT 1 FROM merchants WHERE owner_account_id=?)' : " AND EXISTS(SELECT 1 FROM merchants WHERE id=? AND owner_account_id=? AND verification_status!='suspended')";
        const statements = [this.statement('INSERT INTO ' + tables[kind] + '(' + keys.join(',') + ') SELECT ' + keys.map(() => '?').join(',') + ' WHERE ' + this.authPredicate(actor) + parentCheck + ' RETURNING id', [...Object.values(all), actor.id, ...(kind === 'merchant' ? [actor.id] : [parent.merchant_id, actor.id])]), this.audit(actor, 'created', kind, id)];
        const result = await this.db.batch(statements);
        if (!result[0].results.length)
            throw Error('forbidden');
        return id;
    }
    async getOwnMerchant(id: string) { return this.owned('merchant', id, await this.actor()); }
    async updateDraft(kind: Kind, id: string, input: Data, expectedVersion?: number) { const actor = await this.actor(), row = await this.owned(kind, id, actor), data = validate(kind, input); this.checkVersion(row, expectedVersion); if (!Object.keys(data).length)
        throw Error('empty_patch'); if (kind === 'campaign')
        { validate(kind, { ...Object.fromEntries(fields.campaign.map(k => [k, row[k]])), ...data }, true); if (Object.keys(data).some(k => data[k] !== row[k])) data.active_status = 'inactive'; } await this.mutate(kind, row, actor, data, 'draft_updated'); }
    async createDraft(kind: 'product' | 'campaign', merchantId: string, input: Data) { const actor = await this.actor(); await this.owned('merchant', merchantId, actor); return this.insert(kind, actor, validate(kind, input, true), { merchant_id: merchantId }); }
    async submit(kind: Kind, id: string, expectedVersion?: number) { const actor = await this.actor(), row = await this.owned(kind, id, actor); this.checkVersion(row, expectedVersion); if (!['pending', 'draft', 'changes_requested', 'rejected'].includes(row[statuses[kind]]))
        throw Error('invalid_transition'); await this.mutate(kind, row, actor, { [statuses[kind]]: 'submitted' }, 'submitted'); }
    async getReviewCandidate(kind: Kind, id: string) { await this.actor(true); const row = await this.statement('SELECT * FROM ' + tables[kind] + ' WHERE id=?', [id]).first<Row>(); if (!row)
        throw Error('not_found'); return row; }
    async review(kind: Kind, id: string, decision: 'approved' | 'rejected' | 'changes_requested' | 'suspended', reason: string, notes: string | null = null, expectedVersion?: number) {
        const actor = await this.actor(true), row = await this.statement('SELECT * FROM ' + tables[kind] + ' WHERE id=?', [id]).first<Row>();
        if (!row)
            throw Error('not_found');
        if (!Number.isSafeInteger(expectedVersion) || row.version !== expectedVersion)
            throw Error('review_version_conflict');
        if (!['approved', 'rejected', 'changes_requested', 'suspended'].includes(decision) || typeof reason !== 'string' || !reason.trim() || reason.length > 2000 || notes !== null && (typeof notes !== 'string' || notes.length > 4000))
            throw Error('invalid_review');
        if (decision !== 'suspended' && !['submitted', 'under_review'].includes(row[statuses[kind]]) || decision === 'suspended' && row[statuses[kind]] === 'suspended')
            throw Error('invalid_transition');
        const data: Data = { [statuses[kind]]: decision };
        if (kind === 'merchant') {
            data.approved_at = decision === 'approved' ? Math.floor(Date.now() / 1000) : null;
            data.verified_at = data.approved_at;
            data.rejected_reason = decision === 'rejected' ? reason : null;
            data.suspended_reason = decision === 'suspended' ? reason : null;
        }
        if (kind === 'product')
            data.enabled = 0;
        if (kind === 'campaign')
            data.active_status = 'inactive';
        await this.mutate(kind, row, actor, data, decision, { decision, reason, notes });
    }
    private checkVersion(row: Row, expectedVersion?: number) {
        if (expectedVersion !== undefined && (!Number.isSafeInteger(expectedVersion) || row.version !== expectedVersion)) throw Error('version_conflict');
    }
    async getMe() {
        const actor = await this.actor();
        const rows = (await this.statement('SELECT * FROM merchants WHERE owner_account_id=? ORDER BY id LIMIT 2', [actor.id]).all<Row>()).results;
        if (!rows.length) throw Error('not_found');
        if (rows.length !== 1) throw Error('multiple_merchants_require_resolution');
        return rows[0];
    }
    async getPrivate(kind: Kind, id: string) {
        const actor = await this.actor();
        const row = await this.statement(kind === 'merchant' ? 'SELECT * FROM merchants WHERE id=? AND owner_account_id=?' : 'SELECT t.* FROM ' + tables[kind] + ' t JOIN merchants m ON m.id=t.merchant_id WHERE t.id=? AND m.owner_account_id=?', [id, actor.id]).first<Row>();
        if (!row) throw Error('not_found');
        return row;
    }
    async listPrivate(kind: Kind, admin = false, after = '', limit = 20) {
        const actor = await this.actor(admin);
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || after.length > 100) throw Error('invalid_query');
        const owner = admin ? '' : kind === 'merchant' ? ' AND t.owner_account_id=?' : ' AND t.merchant_id IN (SELECT id FROM merchants WHERE owner_account_id=?)';
        return (await this.statement('SELECT t.* FROM ' + tables[kind] + ' t WHERE t.id>?' + owner + ' ORDER BY t.id LIMIT ?', [after, ...(admin ? [] : [actor.id]), limit]).all<Row>()).results;
    }
    async setProductEnabled(id: string, enabled: boolean, expectedVersion?: number) {
        const actor = await this.actor(true), row = await this.getReviewCandidate('product', id);
        this.checkVersion(row, expectedVersion);
        if (typeof enabled !== 'boolean') throw Error('invalid_input');
        await this.mutate('product', row, actor, { enabled: enabled ? 1 : 0 }, enabled ? 'published' : 'unpublished');
    }
    async scheduleCampaign(id: string, expectedVersion?: number) {
        const actor = await this.actor(true), row = await this.getReviewCandidate('campaign', id);
        this.checkVersion(row, expectedVersion);
        if (row.review_status !== 'approved') throw Error('invalid_transition');
        await this.mutate('campaign', row, actor, { schedule_status: 'scheduled' }, 'scheduled');
    }
    async activateCampaign(id: string, expectedVersion?: number) {
        const actor = await this.actor(true), row = await this.getReviewCandidate('campaign', id);
        this.checkVersion(row, expectedVersion);
        await this.mutate('campaign', row, actor, { active_status: 'active' }, 'published');
    }
    async pauseCampaign(id: string, expectedVersion?: number) {
        const actor = await this.actor(true), row = await this.getReviewCandidate('campaign', id);
        this.checkVersion(row, expectedVersion);
        await this.mutate('campaign', row, actor, { active_status: 'paused' }, 'unpublished');
    }
    async markPaymentStatus(id: string, status: 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded', expectedVersion?: number): Promise<void> {
        const actor = await this.actor(true);
        if (!this.previewPaymentSimulation) throw Error('payment_adapter_not_implemented');
        if (!['unpaid', 'pending', 'paid', 'failed', 'refunded'].includes(status)) throw Error('invalid_payment_status');
        const row = await this.getReviewCandidate('campaign', id);
        this.checkVersion(row, expectedVersion);
        await this.mutate('campaign', row, actor, { payment_status: status, ...(status === 'paid' ? {} : { active_status: 'inactive' }) }, 'preview_payment_status_changed');
    }
    async addProductLink(productId: string, input: Data) {
        const actor = await this.actor(), row = await this.owned('product', productId, actor);
        if (Object.keys(input).some(k => !['link_type', 'label', 'url', 'is_primary', 'enabled'].includes(k)) || !linkTypes.includes(String(input.link_type)) || typeof input.label !== 'string' || !input.label.trim() || input.label.length > 200)
            throw Error('invalid_link');
        const url = safeUrl(String(input.url), String(input.link_type)), enabled = input.enabled ?? 1, primary = input.is_primary ?? 0;
        if (![0, 1].includes(Number(enabled)) || typeof enabled !== 'number' || ![0, 1].includes(Number(primary)) || typeof primary !== 'number' || input.link_type === 'platform_checkout' && enabled !== 0)
            throw Error('invalid_link');
        const id = crypto.randomUUID();
        const result = await this.db.batch([this.statement("INSERT INTO product_links(id,product_id,link_type,label,url,is_primary,enabled) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM merchant_products p JOIN merchants m ON m.id=p.merchant_id JOIN merchant_accounts a ON a.id=m.owner_account_id WHERE p.id=? AND p.version=? AND a.id=? AND a.status NOT IN ('suspended','rejected') AND m.verification_status!='suspended') RETURNING id", [id, productId, input.link_type, input.label, url, primary, enabled, productId, row.version, actor.id]), this.audit(actor, 'link_created', 'product', productId)]);
        if (!result[0].results.length)
            throw Error('conflict_or_forbidden');
        return id;
    }
    async getProductLinks(productId: string, admin = false) {
        if (admin) await this.getReviewCandidate('product', productId);
        else await this.getPrivate('product', productId);
        return (await this.statement('SELECT id,product_id,link_type,label,url,is_primary,enabled,version FROM product_links WHERE product_id=? ORDER BY id', [productId]).all()).results;
    }
    async updateProductLink(productId: string, linkId: string, input: Data, expectedVersion: number) {
        const actor = await this.actor(), product = await this.owned('product', productId, actor);
        this.checkVersion(product, expectedVersion);
        const row = await this.statement('SELECT * FROM product_links WHERE id=? AND product_id=?', [linkId, productId]).first<Row>();
        if (!row) throw Error('not_found');
        if (!input || !Object.keys(input).length || Object.keys(input).some(k => !['link_type', 'label', 'url', 'is_primary', 'enabled'].includes(k))) throw Error('invalid_link');
        const data = { link_type: row.link_type, label: row.label, url: row.url, is_primary: row.is_primary, enabled: row.enabled, ...input };
        if (!linkTypes.includes(String(data.link_type)) || typeof data.label !== 'string' || !data.label.trim() || data.label.length > 200
            || ![0, 1].includes(data.enabled) || ![0, 1].includes(data.is_primary) || data.link_type === 'platform_checkout' && data.enabled !== 0) throw Error('invalid_link');
        data.url = safeUrl(String(data.url), String(data.link_type));
        const result = await this.db.batch([
            this.statement("UPDATE product_links SET link_type=?,label=?,url=?,is_primary=?,enabled=?,version=version+1,updated_at=unixepoch() WHERE id=? AND product_id=? AND version=? AND EXISTS(SELECT 1 FROM merchant_products p JOIN merchants m ON m.id=p.merchant_id JOIN merchant_accounts a ON a.id=m.owner_account_id WHERE p.id=? AND p.version=? AND a.id=? AND a.role='merchant' AND a.status NOT IN ('suspended','rejected') AND m.verification_status!='suspended') RETURNING id", [data.link_type, data.label, data.url, data.is_primary, data.enabled, linkId, productId, row.version, productId, product.version, actor.id]),
            this.audit(actor, 'link_updated', 'product', productId),
        ]);
        if (!result[0].results.length) throw Error('conflict_or_forbidden');
    }
    async recordMetrics(campaignId: string, date: string, impressions: number, clicks: number) {
        const actor = await this.actor(true);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || ![impressions, clicks].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000))
            throw Error('invalid_metrics');
        await this.db.batch([this.statement('INSERT INTO ad_metrics_daily(campaign_id,date,impressions,clicks) SELECT ?,?,?,? WHERE ' + this.authPredicate(actor) + ' ON CONFLICT(campaign_id,date) DO UPDATE SET impressions=excluded.impressions,clicks=excluded.clicks', [campaignId, date, impressions, clicks, actor.id]), this.audit(actor, 'metrics_snapshot', 'campaign', campaignId)]);
    }
    async listPublic(resource: 'merchants' | 'products' | 'campaigns', options: {
        id?: string;
        after?: string;
        limit?: number;
        homepage?: boolean;
        country?: string;
        locale?: string;
        placement?: string;
    } = {}) {
        if (!['merchants', 'products', 'campaigns'].includes(resource))
            throw Error('invalid_resource');
        const limit = options.limit ?? 20;
        if (!Number.isInteger(limit) || limit < 1 || limit > 100)
            throw Error('invalid_limit');
        const where: string[] = [], values: Value[] = [];
        for (const [key, column] of [['id', 'id'], ['after', 'id'], ['country', 'country_code'], ['locale', 'locale'], ['placement', 'placement']] as const) {
            const value = options[key];
            if (value !== undefined) {
                if (typeof value !== 'string' || value.length > 100 || !value)
                    throw Error('invalid_filter');
                if ((key === 'locale' || key === 'placement') && resource !== 'campaigns' || key === 'country' && resource === 'products')
                    throw Error('invalid_filter');
                where.push(column + (key === 'after' ? '>?' : '=?'));
                values.push(value);
            }
        }
        if (options.homepage) {
            if (resource !== 'campaigns')
                throw Error('invalid_filter');
            where.push("placement IN ('home_hero','home_featured')");
        }
        const result = await this.statement('SELECT * FROM public_' + resource + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY id LIMIT ?', [...values, limit]).all<Row>();
        if (resource === 'products')
            for (const row of result.results)
                row.links = (await this.statement('SELECT * FROM public_product_links WHERE product_id=? ORDER BY is_primary DESC,id', [row.id]).all()).results;
        return result.results;
    }
}
