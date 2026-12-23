import { clear, reply, sameSite } from '../_lib.js';
export const POST = (r: Request) => sameSite(r) ? reply(200, { ok: true }, clear()) : reply(403, { error: 'forbidden' });
