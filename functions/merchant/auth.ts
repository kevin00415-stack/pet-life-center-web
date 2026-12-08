import type { Database } from './service';

export type AuthRole = 'anonymous' | 'merchant_owner' | 'platform_admin' | 'reviewer' | 'staff';
export interface AuthContext { userId: string; accountId: string; role: AuthRole; source: 'preview' | 'provider' }
export interface AuthProviderAdapter { authenticate(request: Request, env: AuthEnvironment): Promise<AuthContext | null> }
export interface AuthEnvironment {
    MERCHANT_DB?: Database;
    MERCHANT_ENV?: string;
    MERCHANT_PREVIEW_AUTH_ENABLED?: string;
    MERCHANT_PREVIEW_IDENTITY_SECRET?: string;
    CF_PAGES_BRANCH?: string;
    CF_PAGES_URL?: string;
}
export const previewSubjects = ['preview-merchant-a', 'preview-merchant-b', 'preview-admin'] as const;
export function requirePreview(env: AuthEnvironment, request: Request): void {
    const url = new URL(request.url);
    // All gates must agree. No custom/production host, main branch, localhost or header override.
    if (env.MERCHANT_ENV !== 'preview' || env.MERCHANT_PREVIEW_AUTH_ENABLED !== 'true'
        || env.CF_PAGES_BRANCH !== 'merchant-p1a-preview'
        || !/^https:\/\/[a-z0-9-]+\.merchant-p1a-preview\.pages\.dev$/.test(url.origin)
        || env.CF_PAGES_URL !== url.origin
        || !env.MERCHANT_PREVIEW_IDENTITY_SECRET || env.MERCHANT_PREVIEW_IDENTITY_SECRET.length < 32)
        throw Error('auth_not_configured');
}
const encoder = new TextEncoder();
function decode(value: string): Uint8Array<ArrayBuffer> {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) throw Error('unauthenticated');
    return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
export class PreviewAuthProviderAdapter implements AuthProviderAdapter {
    async authenticate(request: Request, env: AuthEnvironment): Promise<AuthContext | null> {
        requirePreview(env, request);
        const bearer = request.headers.get('Authorization');
        if (!bearer) return null;
        if (!bearer.startsWith('Bearer ') || bearer.length > 2048) throw Error('unauthenticated');
        let claims: { sub: string; aud: string; exp: number; iat: number };
        try {
            const parts = bearer.slice(7).split('.');
            if (parts.length !== 2) throw Error();
            const [payload, signature] = parts;
            const key = await crypto.subtle.importKey('raw', encoder.encode(env.MERCHANT_PREVIEW_IDENTITY_SECRET!), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
            if (!await crypto.subtle.verify('HMAC', key, decode(signature), encoder.encode(payload))) throw Error();
            claims = JSON.parse(new TextDecoder().decode(decode(payload)));
            const now = Math.floor(Date.now() / 1000);
            if (!claims || Object.keys(claims).sort().join(',') !== 'aud,exp,iat,sub'
                || !previewSubjects.includes(claims.sub as typeof previewSubjects[number])
                || claims.aud !== new URL(request.url).origin
                || !Number.isSafeInteger(claims.exp) || !Number.isSafeInteger(claims.iat)
                || claims.iat > now || claims.exp <= now || claims.exp <= claims.iat || claims.exp - claims.iat > 600) throw Error();
        } catch { throw Error('unauthenticated'); }
        if (!env.MERCHANT_DB) throw Error('service_unavailable');
        const row = await env.MERCHANT_DB.prepare('SELECT id,role,status FROM merchant_accounts WHERE auth_user_id=?').bind(claims.sub).first<{ id: string; role: string; status: string }>();
        if (!row || ['suspended', 'rejected'].includes(row.status)) throw Error('forbidden');
        if (!['merchant', 'admin'].includes(row.role) || row.role === 'admin' && row.status !== 'approved') throw Error('forbidden');
        return { userId: claims.sub, accountId: row.id, role: row.role === 'admin' ? 'platform_admin' : 'merchant_owner', source: 'preview' };
    }
}
export class UnconfiguredAuthProviderAdapter implements AuthProviderAdapter {
    async authenticate(): Promise<never> { throw Error('auth_not_configured'); }
}
export async function authenticate(request: Request, env: AuthEnvironment): Promise<AuthContext> {
    const adapter = env.MERCHANT_ENV === 'preview' ? new PreviewAuthProviderAdapter() : new UnconfiguredAuthProviderAdapter();
    const actor = await adapter.authenticate(request, env);
    if (!actor) throw Error('unauthenticated');
    return actor;
}
