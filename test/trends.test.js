// Stars by kind and day (src/trends.js, docs/adr/0002).
import { expect, test } from 'bun:test';
import { handle } from '../src/index.js';
import { buildLines, buildTrends, TREND_DAYS } from '../src/trends.js';
import { fakeD1 } from './fake-d1.js';

const TODAY = '2026-12-26';
const day = (n) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
const mcp = (slug) => ({ slug, repo: `o/${slug}`, name: slug, topics: 'mcp-server', tagline: '' });
const snap = (slug, n, stars) => ({ slug, day: day(n), stars });

test('gains are added up by kind and day, and a missing day goes to the next one', () => {
  const t = buildTrends([mcp('a'), mcp('b')], [snap('a', 3, 10), snap('a', 2, 15), snap('a', 0, 25), snap('b', 1, 100), snap('b', 0, 107)], TODAY);
  expect(t.days).toHaveLength(TREND_DAYS);
  expect(t.days.at(-1)).toBe(TODAY);
  expect(Object.keys(t.kinds)).toEqual(['agents/mcp']);
  expect(t.kinds['agents/mcp'].label).toBe('AI agents: MCP servers');
  expect(t.kinds['agents/mcp'].gain.slice(-4)).toEqual([0, 5, 0, 17]);
});

test('a newly listed product is not a jump, and lost stars count as nothing', () => {
  const t = buildTrends([mcp('new'), mcp('drop')], [snap('new', 0, 90000), snap('drop', 1, 500), snap('drop', 0, 20)], TODAY);
  expect(t.kinds['agents/mcp'].gain.every((n) => n === 0)).toBe(true);
  expect(t.products).toEqual([]);
});

test('the fastest products come with their kind, gains and a line of 30 days', () => {
  const plain = { slug: 'x', repo: 'o/x', name: 'x', topics: '', tagline: '' };
  const t = buildTrends([mcp('a'), plain, { ...mcp('awesome-list'), repo: 'o/awesome-list' }], [snap('a', 40, 10), snap('a', 5, 60), snap('a', 0, 70), snap('x', 1, 1), snap('x', 0, 500), snap('awesome-list', 1, 1), snap('awesome-list', 0, 9000)], TODAY);
  expect(t.products.map((p) => [p.repo, p.kind, p.stars, p.day, p.week, p.month])).toEqual([['o/x', undefined, 500, 499, 499, 499], ['o/a', 'agents/mcp', 70, 10, 60, 60]]);
  expect(t.products[1].line).toHaveLength(30);
  expect(t.products[1].line.slice(-6)).toEqual([60, 60, 60, 60, 60, 70]);
});

test('GET /api/v1/trends hands out what the job saved, and says when there is nothing', async () => {
  const env = { DB: fakeD1(), INGEST_KEY: 'k' }, now = () => Date.parse(`${TODAY}T12:00:00Z`);
  const ask = (path, init) => handle(new Request(`https://ranker.flisk.si${path}`, init), env, { now });
  expect((await ask('/api/v1/trends')).status).toBe(503);
  const made = buildTrends([mcp('a')], [snap('a', 1, 1), snap('a', 0, 3)], TODAY);
  expect((await ask('/api/view?name=trends', { method: 'POST', body: JSON.stringify(made) })).status).toBe(401);
  expect((await ask('/api/view?name=trends', { method: 'POST', headers: { authorization: 'Bearer k' }, body: JSON.stringify(made) })).status).toBe(200);
  const res = await ask('/api/v1/trends');
  expect(res.headers.get('access-control-allow-origin')).toBe('*');
  expect(await res.json()).toEqual(made);
});

test('every product has its days and its weeks, and one that we know for a short time has short lists', () => {
  const { day: last, products } = buildLines([mcp('a'), mcp('new'), mcp('none'), { ...mcp('awesome-list'), repo: 'o/awesome-list' }, { ...mcp('s'), repo: 'site/s' }],
    [snap('a', 400, 1), snap('a', 40, 10), snap('a', 5, 60), snap('a', 0, 70), snap('new', 8, 5), snap('new', 7, 6), snap('new', 0, 9), snap('awesome-list', 1, 1), snap('awesome-list', 0, 4), snap('s', 0, 1)], TODAY);
  expect(last).toBe(TODAY);
  expect(Object.keys(products)).toEqual(['o/a', 'o/new', 'o/awesome-list']);
  expect(products['o/a'].s).toBe(70);
  expect(products['o/a'].d).toHaveLength(30);
  expect(products['o/a'].d.slice(-6)).toEqual([50, 0, 0, 0, 0, 10]);
  expect(products['o/a'].w).toHaveLength(52);
  expect(products['o/a'].w.slice(-6)).toEqual([9, 0, 0, 0, 0, 60]);
  expect(products['o/new']).toEqual({ s: 9, d: [1, 0, 0, 0, 0, 0, 0, 3], w: [3] });
  expect(products['o/awesome-list']).toEqual({ s: 4, d: [3], w: [] });
});

test('GET /api/v1/trends/products hands out the saved text, also in parts, and says when it is old', async () => {
  const env = { DB: fakeD1(), INGEST_KEY: 'k' };
  let time = Date.parse(`${TODAY}T12:00:00Z`);
  const ask = (path, init) => handle(new Request(`https://ranker.flisk.si${path}`, init), env, { now: () => time });
  expect((await ask('/api/v1/trends/products')).status).toBe(503);
  const products = Object.fromEntries(Array.from({ length: 20000 }, (_, i) => [`o/p${i}`, { s: i, d: Array(30).fill(i), w: [i] }]));
  const saved = await ask('/api/view?name=lines', { method: 'POST', headers: { authorization: 'Bearer k' }, body: JSON.stringify({ day: TODAY, products }) });
  expect((await saved.json()).saved).toBeGreaterThan(1);
  const res = await ask('/api/v1/trends/products');
  expect([res.status, res.headers.get('content-type'), res.headers.get('access-control-allow-origin')]).toEqual([200, expect.stringContaining('application/json'), '*']);
  expect((await res.json()).products).toEqual(products);
  time += 30 * 864e5;
  expect((await ask('/api/v1/trends/products')).status).toBe(503);
});
