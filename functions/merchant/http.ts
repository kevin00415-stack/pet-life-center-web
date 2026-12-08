import { authenticate, type AuthEnvironment } from './auth';
import { MerchantService, type Kind, type Data } from './service';
import { adminSerializer, privateSerializer } from './serializers';

interface Context { request: Request; env: AuthEnvironment }
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const kinds: Record<string, Kind> = { merchants: 'merchant', products: 'product', campaigns: 'campaign' };
function exact(body: Record<string, unknown>, keys: string[]) {
    if (Object.keys(body).some(k => !keys.includes(k))) throw Error('unknown_field');
}
function version(request: Request): number {
    const match = /^"([1-9][0-9]*)"$/.exec(request.headers.get('If-Match') ?? '');
    if (!match || !Number.isSafeInteger(Number(match[1]))) throw Error('precondition_required');
    return Number(match[1]);
}
async function input(request: Request): Promise<Record<string, any>> {
    if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') throw Error('unsupported_media_type');
    if (Number(request.headers.get('Content-Length')) > 32768) throw Error('payload_too_large');
    const reader = request.body?.getReader();
    if (!reader) throw Error('invalid_input');
    const chunks: Uint8Array[] = []; let size = 0;
    try {
        while (true) {
            const { value, done } = await reader.read(); if (done) break;
            size += value.length;
            if (size > 32768) { await reader.cancel(); throw Error('payload_too_large'); }
            chunks.push(value);
        }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    let body;
    try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { throw Error('invalid_input'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('invalid_input');
    return body;
}
export async function handlePrivate({ request, env }: Context, admin: boolean): Promise<Response> {
    try {
        const actor = await authenticate(request, env);
        if (!env.MERCHANT_DB) throw Error('service_unavailable');
        if (actor.role !== (admin ? 'platform_admin' : 'merchant_owner')) throw Error('forbidden');
        const url = new URL(request.url);
        if (request.headers.has('Origin') && request.headers.get('Origin') !== url.origin
            || request.headers.get('Sec-Fetch-Site') === 'cross-site') throw Error('forbidden');
        const service = new MerchantService(env.MERCHANT_DB, { userId: actor.userId }, actor.source === 'preview');
        const prefix = admin ? '/api/admin/' : '/api/merchant/';
        const parts = url.pathname.slice(prefix.length).split('/');
        if (!url.pathname.startsWith(prefix) || parts.some(p => !/^[a-zA-Z0-9_-]{1,100}$/.test(p)) || parts.length > 4) throw Error('not_found');
        const [resource, id, action, linkId] = parts;
        if (linkId && (admin || resource !== 'products' || action !== 'links' || request.method !== 'PATCH')) throw Error('not_found');
        const isList = request.method === 'GET' && parts.length === 1 && !!kinds[resource];
        const allowedQuery = isList ? ['limit', 'after'] : [];
        if ([...url.searchParams.keys()].some(k => !allowedQuery.includes(k) || url.searchParams.getAll(k).length !== 1)) throw Error('invalid_query');
        const read = async (kind: Kind, key: string) => {
            const item = admin ? adminSerializer(kind, await service.getReviewCandidate(kind, key)) : privateSerializer(kind, await service.getPrivate(kind, key));
            if (kind === 'product') item.links = await service.getProductLinks(key, admin);
            return item;
        };
        if (linkId) {
            await service.updateProductLink(id, linkId, await input(request) as Data, version(request));
            return json(await read('product', id));
        }
        if (!admin && parts.length === 1 && resource === 'application' && request.method === 'POST') {
            const key = await service.createMerchantApplication(await input(request) as Data);
            return json(await read('merchant', key), 201);
        }
        if (!admin && parts.length === 1 && ['me', 'submit'].includes(resource)) {
            const me = await service.getMe();
            if (resource === 'me' && request.method === 'GET') return json(privateSerializer('merchant', me));
            if (resource === 'me' && request.method === 'PATCH') await service.updateDraft('merchant', me.id, await input(request) as Data, version(request));
            else if (resource === 'submit' && request.method === 'POST') { exact(await input(request), []); await service.submit('merchant', me.id, version(request)); }
            else throw Error('method_not_allowed');
            return json(await read('merchant', me.id));
        }
        const kind = kinds[resource];
        if (!kind || !admin && kind === 'merchant') throw Error('not_found');
        if (isList) {
            const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 20;
            const rows = await service.listPrivate(kind, admin, url.searchParams.get('after') ?? '', limit);
            return json({ items: rows.map(row => admin ? adminSerializer(kind, row) : privateSerializer(kind, row)), nextCursor: rows.length === limit ? rows.at(-1)?.id : null });
        }
        if (!id && request.method === 'POST' && !admin && kind !== 'merchant') {
            const me = await service.getMe();
            const key = await service.createDraft(kind, me.id, await input(request) as Data);
            return json(await read(kind, key), 201);
        }
        if (!id) throw Error('method_not_allowed');
        if (!action && request.method === 'GET') return json(await read(kind, id));
        if (!action && request.method === 'PATCH' && !admin) {
            await service.updateDraft(kind, id, await input(request) as Data, version(request));
            return json(await read(kind, id));
        }
        if (request.method !== 'POST' || !action) throw Error('method_not_allowed');
        const body = await input(request);
        if (!admin) {
            if (action === 'submit') { exact(body, []); await service.submit(kind, id, version(request)); }
            else if (action === 'links' && kind === 'product') return json({ id: await service.addProductLink(id, body as Data) }, 201);
            else throw Error('forbidden');
        } else {
            const expectedVersion = version(request);
            const decisions = { approve: 'approved', reject: 'rejected', suspend: 'suspended', 'request-changes': 'changes_requested' } as const;
            if (Object.hasOwn(decisions, action)) {
                exact(body, ['reason', 'notes']);
                await service.review(kind, id, decisions[action as keyof typeof decisions], body.reason, body.notes ?? null, expectedVersion);
            } else if (kind === 'product' && action === 'publication') {
                exact(body, ['enabled']); await service.setProductEnabled(id, body.enabled, expectedVersion);
            } else if (kind === 'campaign' && action === 'payment-status') {
                exact(body, ['status']); await service.markPaymentStatus(id, body.status, expectedVersion);
                return json({ item: await read(kind, id), simulated: true, paymentProcessed: false });
            } else if (kind === 'campaign' && ['schedule', 'activate', 'pause'].includes(action)) {
                exact(body, []);
                if (action === 'schedule') await service.scheduleCampaign(id, expectedVersion);
                if (action === 'activate') await service.activateCampaign(id, expectedVersion);
                if (action === 'pause') await service.pauseCampaign(id, expectedVersion);
            } else throw Error('not_found');
        }
        return json(await read(kind, id));
    } catch (error) {
        const message = error instanceof Error ? error.message : '';
        const codes: Record<string, number> = { unauthenticated: 401, forbidden: 403, not_found: 404, method_not_allowed: 405, version_conflict: 409, review_version_conflict: 409, conflict_or_forbidden: 409, entity_locked: 409, invalid_transition: 409, multiple_merchants_require_resolution: 409, precondition_required: 428, payload_too_large: 413, unsupported_media_type: 415, auth_not_configured: 503, service_unavailable: 503, payment_adapter_not_implemented: 501 };
        if (codes[message]) return json({ error: message }, codes[message]);
        if (/\b(product_not_eligible|campaign_not_eligible)\b/.test(message)) return json({ error: 'invalid_transition' }, 409);
        if (/^(invalid_|unknown_field$|required_field$|empty_patch$|url_host_not_allowed$)/.test(message)) return json({ error: 'invalid_input' }, 422);
        // SQL text, constraints and input values must never escape through errors.
        return json({ error: 'service_unavailable' }, 503);
    }
}
