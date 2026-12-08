import { handlePrivate } from '../../merchant/http';
export const onRequest = (context: Parameters<typeof handlePrivate>[0]) => handlePrivate(context, false);
