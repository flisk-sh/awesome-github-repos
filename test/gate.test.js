import { test, expect } from 'bun:test';
import RULES from '../src/ethics-rules.json';
import { forgetRules } from '../src/ethics.js';
import { judge, readRules, reviewWord, withoutBlocked } from '../src/gate.js';
import { buildCatalog } from '../src/catalog.js';
import { buildView } from '../src/view.js';
import { handle } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';

const NOW = Date.UTC(2026, 11, 28);
const good = { repo: 'o/tool', name: 'tool', tagline: 'A tool', topics: 'cli', homepage: '', license: 'MIT', stars: 500, forks: 40 };
const info = { fork: false, archived: false, created: '2025-01-01T00:00:00Z' };
const gate = { ...RULES, trusted: { ...RULES.trusted, github: ['o/casino-math'] }, blocked: { ...RULES.blocked, github: ['Bad/Repo'], domains: ['bad.example'] } };
const of = (change, i = info) => judge({ ...good, ...change }, i, { now: NOW, gate });

test('a plain product is recommended', () => expect(of({})).toEqual({ state: 'recommended', reasons: [] }));

test('the list blocks however the name is written, a website and a homepage too, and trusts over a word', () => {
  for (const p of [{ repo: 'bad/repo' }, { repo: 'site/www.bad.example' }, { homepage: 'https://bad.example/x' }]) expect(of(p)).toEqual({ state: 'blocked', reasons: [] });
  expect(of({ repo: 'o/casino-math' }).state).toBe('recommended');
  expect(withoutBlocked([{ repo: 'bad/repo' }, good], gate)).toEqual([good]);
});

test('a word waits for a person and never blocks; crypto libraries and password cracking pass', () => {
  expect(of({ tagline: 'Best online Casino bonus' })).toEqual({ state: 'listed', reasons: ['word: casino'] });
  expect(reviewWord({ repo: 'x/seed-phrase-finder' })).toBe('seed phrase');
  expect(reviewWord({ tagline: '线上赌场' })).toBe('赌场');
  for (const tagline of ['A crypto library', 'Password cracking benchmark', 'Better than a crackling fire']) expect(reviewWord({ tagline })).toBe('');
});

test('each weak sign keeps a product listed, with its reason', () => {
  expect(of({ license: '' }).reasons).toEqual(['no license']);
  expect(of({ stars: 5000, forks: 10 }).reasons).toEqual(['many stars, few forks']);
  expect(of({}, { ...info, fork: true }).reasons).toEqual(['fork']);
  expect(of({}, { ...info, created: '2026-12-20T00:00:00Z' }).reasons).toEqual(['new repository']);
  expect(of({}, null).reasons).toEqual(['not checked']);
  expect(of({ repo: 'site/x.com' }, undefined).reasons).toEqual(['website only']);
});

test('the catalog names a blocked repo with nothing else, keyed in lower case', () => {
  const products = [{ slug: 'o-tool', ...good, repo: 'O/Tool' }, { slug: 'bad-repo', ...good, repo: 'Bad/Repo' }];
  const snaps = ['2026-12-20', '2026-12-28'].map((day, i) => ({ slug: 'o-tool', day, stars: 500 + i * 7, forks: 40 }));
  const c = buildCatalog(products, buildView({ products: [products[0]], snaps, mentions: [] }, '2026-12-28'), { 'o-tool': info }, { now: NOW, gate });
  expect(c.items[1]).toEqual({ repo: 'bad/repo', state: 'blocked' });
  expect(c.items[0]).toMatchObject({ repo: 'o/tool', stars: 507, gain_week: 7, state: 'recommended', page: 'https://ranker.flisk.si/p/o-tool' });
});

test('/catalog.json points at the branch, and /api/v1/seed leaves out what waits for a person', async () => {
  const db = fakeD1();
  for (const [host, line] of [['a.com', 'Notes'], ['b.com', 'Casino bonus']]) db.raw.run('INSERT INTO products (slug, repo, name, tagline, created) VALUES (?,?,?,?,1)', [`site-${host.replace('.', '-')}`, `site/${host}`, host, line]);
  const call = (path) => handle(new Request('https://ranker.flisk.si' + path), { DB: db }, { now: () => NOW });
  const r = await call('/catalog.json');
  expect(r.status).toBe(302);
  expect(r.headers.get('location')).toBe('https://raw.githubusercontent.com/flisk-sh/awesome-github-repos/catalog/catalog.json');
  expect((await (await call('/api/v1/seed')).json()).items.map((x) => x.name)).toEqual(['a.com']);
});

test('a product that is blocked after the pages were built leaves them, the lookup and the API', async () => {
  const db = fakeD1(), day = new Date(NOW).toISOString().slice(0, 10);
  for (const n of ['fine', 'shady']) {
    db.raw.run('INSERT INTO products (slug, repo, name, tagline, created) VALUES (?,?,?,?,1)', [`o-${n}`, `o/${n}`, n, 'A tool']);
    db.raw.run('INSERT INTO snapshots (slug, day, stars) VALUES (?,?,?)', [`o-${n}`, day, 9]);
  }
  let blocked = [];
  const fetch = async (u) => (String(u).endsWith('/ethics/rules.json') ? Response.json({ ...RULES, blocked: { ...RULES.blocked, github: blocked } }) : new Response('', { status: 404 }));
  const call = async (path) => { forgetRules(); return (await handle(new Request('https://ranker.flisk.si' + path), { DB: db }, { fetch, now: () => NOW })).text(); };
  const all = async () => [await call('/'), await call('/api/lookup?q=tool'), await call('/api/repos')].map((t) => [t.includes('fine'), t.includes('shady')]);
  expect(await all()).toEqual(Array(3).fill([true, true]));
  blocked = ['o/shady'];
  expect(await all()).toEqual(Array(3).fill([true, false]));
  forgetRules();
  await readRules(async () => Response.json(RULES), null);
});
