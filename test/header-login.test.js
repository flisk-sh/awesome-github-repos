import { test, expect } from 'bun:test';
import { handle } from '../src/index.js';
import { userBox } from '../src/page.js';
import { fakeD1 } from './fake-d1.js';
import { LOGIN, signIn } from './session.js';

// The org bar (flisk.si/assets/bar.js) reads the signed-in login from [data-flisk-login]: its whole text must be the login.
const O = 'https://ranker.flisk.si';
async function session() {
  const env = { DB: fakeD1(), ...LOGIN };
  return { env, cookie: (await signIn(env)).cookie };
}
const hooks = (html) => [...html.matchAll(/<span data-flisk-login(?: data-flisk-as="\d+")?>([^<]*)<\/span>/g)].map((m) => m[1]);

test('userBox: login alone in the hook, text and link unchanged, escaped', () => {
  expect(userBox('octo-cat')).toBe('<a class="sw" href="/auth/start?switch=1">Switch account</a><a class="me" href="/auth/signout" title="Sign out"><span data-flisk-login>octo-cat</span> &middot; signed in</a>');
  expect(userBox('<b>x')).toContain('<span data-flisk-login>&lt;b&gt;x</span>');
  expect(userBox(null)).not.toContain('data-flisk-login');
});

test('signed in: every html page has exactly one hook with the login; private', async () => {
  const { env, cookie } = await session();
  for (const path of ['/', '/submit', '/compare', '/live', '/badges', '/p/nope-not-listed']) {
    const r = await handle(new Request(O + path, { headers: { cookie } }), env);
    expect(r.headers.get('content-type')).toContain('text/html');
    expect(r.headers.get('cache-control')).toContain('private');
    expect(hooks(await r.text())).toEqual(['octo-cat']);
  }
});

test('signed out and forged cookie: no hook', async () => {
  const { env } = await session();
  for (const headers of [{}, { cookie: '__Host-flisk_ranker=evil.abc' }]) {
    const html = await (await handle(new Request(O + '/submit', { headers }), env)).text();
    expect(html).not.toContain('data-flisk-login');
    expect(html).toContain('href="/auth/start"');
  }
});

test('the public home has a validator, while signed-in home stays private', async () => {
  const { env, cookie } = await session();
  const home = (headers = {}, method = 'GET') => handle(new Request(O + '/', { headers, method }), env);
  const guest = await home();
  const tag = guest.headers.get('etag');
  expect(guest.headers.get('cache-control')).toBe('public, max-age=300');
  expect(guest.headers.get('vary')).toBe('Cookie');
  expect(tag).toMatch(/^"[0-9a-f]{64}"$/);
  const cached = await home({ 'if-none-match': tag });
  expect(cached.status).toBe(304);
  expect(cached.headers.get('vary')).toBe('Cookie');
  expect(await cached.text()).toBe('');
  const head = await home({}, 'HEAD');
  expect(head.headers.get('etag')).toBe(tag);
  expect(await head.text()).toBe('');
  const signedIn = await home({ cookie, 'if-none-match': tag });
  expect(signedIn.status).toBe(200);
  expect(signedIn.headers.get('cache-control')).toBe('private, no-store');
  expect(signedIn.headers.get('vary')).toBe('Cookie');
  expect(hooks(await signedIn.text())).toEqual(['octo-cat']);
});
