import { test, expect } from 'bun:test';
import worker, { handle } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';
import { LOGIN, signIn } from './session.js';

const O = 'https://ranker.flisk.si';
const newEnv = () => ({ DB: fakeD1(), ...LOGIN });
const get = (env, path, cookie) => handle(new Request(O + path, { headers: cookie ? { cookie } : {} }), env);

test('sign-in: /login goes to login.flisk.si, /auth/done sets a signed cookie, nav shows the name', async () => {
  const env = newEnv(), { start, done, cookie } = await signIn(env, { login: 'odykyi' });
  const to = new URL(start.headers.get('location'));
  expect(to.origin + to.pathname).toBe('https://login.flisk.si/start');
  expect(to.searchParams.get('return')).toStartWith(`${O}/auth/done?s=`);
  expect(done.headers.get('location')).toBe('/submit');
  expect(await (await get(env, '/submit', cookie)).text()).toContain('odykyi');
  const forged = await (await get(env, '/submit', '__Host-flisk_ranker=evil.abc')).text();
  expect(forged).not.toContain('evil');
});

test('a sign-in this browser did not start, a wrong token and a token for another site are refused', async () => {
  const env = newEnv();
  expect((await get(env, '/auth/done?s=x&flisk_token=x')).status).toBe(400);
  expect((await signIn(env, {}, 'https://chat.flisk.si')).done.status).toBe(400);
  expect((await signIn(env, { login: 'no spaces' })).done.status).toBe(400);
});

test('without its secret the site signs nobody in, and still opens', async () => {
  const env = { ...newEnv(), SESSION_SECRET: undefined };
  expect((await get(env, '/submit', '__Host-flisk_ranker=evil.abc')).status).toBe(200);
  expect((await signIn(env)).cookie).toBeUndefined();
});

test('Switch account opens the picker, and the session of now stays until the other one is there', async () => {
  const env = newEnv(), { cookie } = await signIn(env);
  expect(await (await get(env, '/', cookie)).text()).toContain('<a class="sw" href="/auth/start?switch=1">Switch account</a>');
  expect(await (await get(env, '/')).text()).not.toContain('switch=1');
  const res = await get(env, '/auth/start?switch=1', cookie);
  expect(new URL(res.headers.get('location')).searchParams.get('prompt')).toBe('select_account');
  expect(res.headers.getSetCookie().some((c) => c.startsWith('__Host-flisk_ranker='))).toBe(false);
});

test('Sign out in a tab from before the switch does not sign out the other account', async () => {
  const env = newEnv(), ada = await signIn(env, { login: 'ada', id: 1 }), ben = await signIn(env, { login: 'ben', id: 2 });
  expect(await (await get(env, '/', ada.cookie)).text()).toContain('href="/auth/signout?as=1" title="Sign out"><span data-flisk-login data-flisk-as="1">ada</span>'); // the page's own link and the org bar
  expect((await get(env, '/auth/signout?as=1', ben.cookie)).headers.get('set-cookie')).toBeNull();
  expect((await get(env, '/auth/signout?as=2', ben.cookie)).headers.get('set-cookie')).toContain('Max-Age=0');
  expect((await get(env, '/auth/signout', ben.cookie)).headers.get('set-cookie')).toContain('Max-Age=0');
});

test('the shared page cache never keeps or gives a signed-in page', async () => {
  const kept = new Map(), env = newEnv(), { cookie } = await signIn(env, { login: 'ada' });
  globalThis.caches = { default: { match: async (k) => kept.get(String(k.url ?? k))?.clone(), put: async (k, r) => void kept.set(String(k.url ?? k), r), delete: async () => true } };
  try {
    const open = (c) => worker.fetch(new Request(`${O}/submit`, { headers: c ? { cookie: c } : {} }), env, { waitUntil() {} }).then((r) => r.text());
    expect(await open(cookie)).toContain('data-flisk-login data-flisk-as="1">ada<');
    expect(await open()).not.toContain('ada<');
    expect(await open(cookie)).toContain('data-flisk-login data-flisk-as="1">ada<');
  } finally { delete globalThis.caches; }
});
