/**
 * Only the named remediation alias is writable for the new branch.
 * CF_PAGES_URL is server-provided metadata, never a client header.
 * Legacy callers retain their existing exact-origin checks independently.
 */
export function remediationPreviewIdentity(request: Request, env: { CF_PAGES_BRANCH?: string; CF_PAGES_URL?: string }) {
  const alias = 'https://website-remediation-preview.pet-life-center-web.pages.dev'
  return env.CF_PAGES_BRANCH === 'website-remediation-preview'
    && new URL(request.url).origin === alias
    && (env.CF_PAGES_URL === alias || /^https:\/\/[a-f0-9]{8}\.pet-life-center-web\.pages\.dev$/.test(env.CF_PAGES_URL ?? ''))
}
