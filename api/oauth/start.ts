import { AUTHORIZE, C, cookie, env, go, redirectUri } from '../_lib.js';
export function GET(r: Request) {
  const { id, secret } = env(); if (!id || !secret) return go('/?connect=soon');
  const state = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
  return go(`${AUTHORIZE}?${new URLSearchParams({ client_id: id, redirect_uri: redirectUri(r), response_type: 'code', state })}`, [cookie(C.state, state, 600)]);
}
