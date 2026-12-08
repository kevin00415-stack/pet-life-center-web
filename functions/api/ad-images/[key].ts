import { serveAdImage } from '../../homepage-ads/images'
import type { AdsEnv } from '../../homepage-ads/service'
export const onRequest = ({ request, env }: { request: Request; env: AdsEnv }) => serveAdImage(request, env)
