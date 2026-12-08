import { uploadAdImage } from '../../homepage-ads/images'
import type { AdsEnv } from '../../homepage-ads/service'
export const onRequest = ({ request, env }: { request: Request; env: AdsEnv }) => uploadAdImage(request, env)
