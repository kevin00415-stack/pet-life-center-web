import { MerchantService, type Database } from '../../merchant/service';
interface Context {
    request: Request;
    env: {
        MERCHANT_DB?: Database;
        MERCHANT_PUBLIC_ENABLED?: string;
    };
}
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
export async function onRequest({ request, env }: Context): Promise<Response> {
    if (request.method !== 'GET')
        return json({ error: 'method_not_allowed' }, 405);
    if (env.MERCHANT_PUBLIC_ENABLED !== 'true' || !env.MERCHANT_DB)
        return json({ error: 'merchant_service_unavailable' }, 503);
    const url = new URL(request.url), parts = url.pathname.replace(/^\/api\/merchant-public\/?/, '').split('/').filter(Boolean);
    const [resource, id] = parts;
    if (parts.length > 2 || !['merchants', 'products', 'campaigns', 'homepage-campaigns'].includes(resource))
        return json({ error: 'not_found' }, 404);
    const allowed = ['limit', 'after', 'country', 'locale', 'placement'];
    if ([...url.searchParams.keys()].some(k => !allowed.includes(k) || url.searchParams.getAll(k).length !== 1))
        return json({ error: 'invalid_query' }, 400);
    const options: Record<string, any> = { id, homepage: resource === 'homepage-campaigns' };
    for (const key of allowed)
        if (url.searchParams.has(key))
            options[key] = key === 'limit' ? Number(url.searchParams.get(key)) : url.searchParams.get(key);
    try {
        const rows = await new MerchantService(env.MERCHANT_DB).listPublic(resource === 'homepage-campaigns' ? 'campaigns' : resource as 'merchants' | 'products' | 'campaigns', options);
        return id ? rows.length ? json(rows[0]) : json({ error: 'not_found' }, 404) : json({ items: rows, nextCursor: rows.length === (options.limit ?? 20) ? rows.at(-1)?.id : null });
    }
    catch (error) {
        if (error instanceof Error && error.message.startsWith('invalid_'))
            return json({ error: 'invalid_query' }, 400);
        return json({ error: 'merchant_service_unavailable' }, 503);
    }
}
