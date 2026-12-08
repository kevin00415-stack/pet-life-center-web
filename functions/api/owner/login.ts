import { startGoogleLogin } from '../../homepage-ads/google-login'
import type { AdsEnv } from '../../homepage-ads/service'
export const onRequest = ({ request, env }: { request: Request; env: AdsEnv }) => startGoogleLogin(request, env)
