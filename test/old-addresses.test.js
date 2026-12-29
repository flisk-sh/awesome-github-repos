// The old addresses go on working after the move to one address for one kind of page (flisk-sh/.github docs/adr/0019).
import { expect, test } from 'bun:test';
import { handle } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';
import { LOGIN, signIn } from './session.js';

const O = 'https://ranker.flisk.si';

test('/login still starts the sign-in and /logout still signs out', async () => {
  const env = { DB: fakeD1(), ...LOGIN }, { cookie } = await signIn(env, { login: 'odykyi' });
  const get = (path) => handle(new Request(O + path, { headers: { cookie } }), env);
  for (const path of ['/auth/start', '/login']) expect((await get(path)).headers.get('location')).toStartWith('https://login.flisk.si/start');
  for (const path of ['/auth/signout', '/logout']) expect((await get(path)).headers.get('set-cookie')).toContain('Max-Age=0');
});
