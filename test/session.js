// Signing in for the tests: the whole way through login.flisk.si with a token of a test key.
import { handle } from '../src/index.js';
import { makeKeys, signToken } from './login-token.js';

const O = 'https://ranker.flisk.si';
const k = await makeKeys();
export const LOGIN = { LOGIN_PUBLIC_KEY: k.publicKey, SESSION_SECRET: 's3cret' };

/** From /login to login.flisk.si and back to /auth/done. */
export async function signIn(env, user = {}, aud = O) {
  const start = await handle(new Request(`${O}/login`), env);
  const back = new URL(new URL(start.headers.get('location')).searchParams.get('return'));
  back.searchParams.set('flisk_token', await signToken(k.signingKey, { login: 'octo-cat', id: 1, aud, ...user }, Date.now()));
  const done = await handle(new Request(back, { headers: { cookie: start.headers.get('set-cookie').split(';')[0] } }), env);
  return { start, done, cookie: done.headers.getSetCookie().find((c) => c.startsWith('__Host-flisk_ranker='))?.split(';')[0] };
}
