// public/openapi.json is a file, so Cloudflare serves it without running the Worker. These tests keep it true.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { handle } from '../src/index.js';
import { buildLines, buildTrends } from '../src/trends.js';
import { doc, expectDescribed } from './described.js';
import { fakeD1 } from './fake-d1.js';

// Not for others: they fill our own pages with HTML, act for our pages, or need the key of our own job.
const OWN = ['/api/export', '/api/history-todo', '/api/ingest', '/api/ingest-facts', '/api/ingest-history', '/api/mentions', '/api/preview', '/api/search', '/api/submit', '/api/view'];
const DAY = '2026-11-30';

test('every address in the code is described, or is one of our own', () => {
  const code = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  const inCode = [...code.matchAll(/path === '(\/api\/[^']+)'/g)].map((m) => m[1]);
  const described = Object.keys(doc.paths).filter((path) => path.startsWith('/api/'));
  expect([...new Set(inCode)].sort()).toEqual([...described, ...OWN].sort());
});

test('every answer is described', async () => {
  const env = { DB: fakeD1(), INGEST_KEY: 'k' };
  const now = Date.parse(`${DAY}T12:00:00Z`);
  const add = (slug, repo, topics, homepage = '') => env.DB.raw.query('INSERT INTO products (slug, repo, name, tagline, homepage, topics, created) VALUES (?,?,?,?,?,?,?)').run(slug, repo, slug, 'words', homepage, topics, now);
  const ask = (path, init) => handle(new Request(`https://ranker.flisk.si${path}`, init), env, { fetch: async () => new Response('', { status: 404 }), now: () => now });
  const get = async (path, status = 200) => expectDescribed(await ask(path), path.split('?')[0], status);
  await get('/api/v1/trends', 503);
  await get('/api/v1/trends/products', 503);

  add('o-a', 'o/a', 'mcp-server');
  add('o-x', 'o/x', '');
  add('site-b-example', 'site/b.example', 'ai', 'https://b.example/');
  add('site-c-example', 'site/c.example', '');
  const snaps = [['o-a', '2026-11-29', 5], ['o-a', DAY, 9], ['o-x', '2026-11-29', 1], ['o-x', DAY, 2]].map(([slug, day, stars]) => ({ slug, day, stars }));
  for (const s of snaps) env.DB.raw.query('INSERT INTO snapshots (slug, day, stars) VALUES (?,?,?)').run(s.slug, s.day, s.stars);
  const products = env.DB.raw.query('SELECT * FROM products').all();
  const save = (name, body) => ask(`/api/view?name=${name}`, { method: 'POST', headers: { authorization: 'Bearer k' }, body: JSON.stringify(body) });
  await save('trends', buildTrends(products, snaps, DAY));
  await save('lines', buildLines(products, snaps, DAY));

  expect((await get('/api/trending?period=weekly')).length).toBeGreaterThan(1);
  await get('/api/trending?period=never', 400);
  expect((await get('/api/lookup?q=o-a')).matches).toHaveLength(1);
  expect((await get('/api/rivals?p=o-a')).rivals).toEqual([]);
  await get('/api/rivals', 400);
  expect((await get('/api/repos')).some((p) => p.kind)).toBe(true);
  expect(await get('/api/v1/stars?repo=https://github.com/o/a')).toEqual({ stars: 9 });
  await get('/api/v1/stars?repo=x', 400);
  await get('/api/v1/stars?repo=https://github.com/no/no', 404);
  expect((await get('/api/v1/trends')).products).toHaveLength(2);
  expect(Object.keys((await get('/api/v1/trends/products')).products)).toContain('o/a');
  expect((await get('/api/v1/seed?limit=1')).next_cursor).toBe('site-b-example');
  await get('/api/v1/seed?limit=0', 400);
  expect((await ask('/badge/o-a.svg')).headers.get('content-type')).toContain('image/svg+xml');
});

test('an unknown /v1 address answers 404 as JSON, and llms.txt links the description', async () => {
  const env = { DB: fakeD1() };
  for (const [path, method] of [['/v1', 'GET'], ['/v1/nothing', 'GET'], ['/v1/a/b', 'GET'], ['/v1/nothing', 'POST']]) {
    const res = await handle(new Request(`https://ranker.flisk.si${path}`, { method }), env);
    expect([path, method, res.status, res.headers.get('content-type')]).toEqual([path, method, 404, 'application/json; charset=utf-8']);
  }
  expect(await (await handle(new Request('https://ranker.flisk.si/llms.txt'), env)).text()).toContain('https://ranker.flisk.si/openapi.json');
});
