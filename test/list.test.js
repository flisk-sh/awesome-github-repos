import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { KINDS } from '../src/kinds.js';
import { added, checkNew, PER_TOPIC, problemOf, readList, row, submit, TOPICS } from '../scripts/list.mjs';

const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const page = (rows) => TOPICS.map((t, i) => `## ${t}\n\n| Repo | What it does | This week |\n| --- | --- | --- |\n${(i ? [row(`z/${i}`, 'Works.')] : rows).join('\n')}\n`).join('\n') + '\n## Add your repo\n\n| any | other | table |\n';
const says = (rows) => readList(page(rows)).bad.join('\n');

test('README.md is right, and its topics are the groups of Ranker', () => {
  const { entries, bad } = readList(README);
  expect(bad).toEqual([]);
  expect(entries.length).toBeGreaterThan(50);
  expect([...TOPICS].sort()).toEqual(Object.values(KINDS).map((k) => k.label).sort());
});

test('README.md and CONTRIBUTING.md show the line that the check accepts', () => {
  const line = row('owner/name', 'What a person can do with it, in one sentence.');
  for (const f of ['README.md', 'CONTRIBUTING.md']) expect(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).toContain(line);
});

test('a wrong line gets the right one back', () => {
  expect(says([row('a/b', 'Works.')])).toBe('');
  expect(says(['- [a/b](https://github.com/a/b) - Works.'])).toContain('write it like this');
  expect(says([row('A/My.Repo', 'Works.').replaceAll('a-my-repo', 'my-repo')])).toContain(row('A/My.Repo', 'Works.'));
  expect(says([row('a/b', 'No full stop')])).toContain('full stop');
  expect(says([row('a/b', `${'x'.repeat(130)}.`)])).toContain('130');
  expect(says([row('a/b', 'Works.'), row('A/B', 'Works.')])).toContain('already on line');
  expect(says([row('b/b', 'Works.'), row('a/a', 'Works.')])).toContain('A to Z');
  expect(says([row('a/b-c', 'Works.'), row('a/b.c', 'Works.')])).toContain('same badge');
  expect(says([])).toContain('has no repos');
  expect(readList(`${page([row('a/b', 'Works.')])}\n## Databases\n\n${row('c/d', 'Works.')}`).bad.join()).toContain('under one of these headings');
});

test('a description cannot hold a link, HTML, code or a name to call', () => {
  for (const text of ['See [me](x).', 'See https://x.test.', '<img src=x>.', 'Run `x`.', 'By @someone.', 'A | b.']) expect(says([row('a/b', text)])).toContain('README.md line');
});

const NOW = Date.UTC(2026, 11, 29);
const good = (full_name, more) => ({ full_name, fork: false, archived: false, license: { spdx_id: 'MIT' }, stargazers_count: 500, pushed_at: '2026-12-01T00:00:00Z', ...more });

test('GitHub decides if a new repo can be on the list, and if Ranker still takes it', async () => {
  const ask = (more, status = 200) => problemOf('a/b', { now: NOW, fetchFn: async () => Response.json(good('a/b', more), { status }) });
  expect(await ask()).toEqual({ why: '', ranker: true });
  for (const [more, words, status] of [[{}, 'no public repo', 404], [{ full_name: 'c/d' }, 'c/d'], [{ fork: true }, 'fork'], [{ archived: true }, 'archived']]) {
    const got = await ask(more, status);
    expect(got.why).toContain(words);
    expect(got.ranker).toBe(false);
  }
  for (const [more, words] of [[{ license: null }, 'license'], [{ stargazers_count: 3 }, 'has 3 stars'], [{ pushed_at: '2026-05-01T00:00:00Z' }, '6 months']]) {
    const got = await ask(more);
    expect(got.why).toContain(words);
    expect(got.ranker).toBe(true);
  }
  await expect(ask({}, 403)).rejects.toThrow('403');
});

/** GitHub and Ranker. `stars` has the numbers of single repos, `refuse` the ones that Ranker does not take. */
function world({ stars = {}, has = [], refuse = [] } = {}) {
  const on = new Set(has), sent = [];
  const fetchFn = async (url, init) => {
    if (url.startsWith('https://api.github.com/repos/')) { const r = url.slice(29); return Response.json(good(r, { stargazers_count: stars[r] ?? 500 })); }
    if (url.endsWith('/api/repos')) return Response.json([...on].map((repo) => ({ repo })));
    if (url.includes('/api/v1/stars')) return new Response('{}', { status: on.has(new URL(new URL(url).searchParams.get('repo')).pathname.slice(1)) ? 200 : 404 });
    const repo = JSON.parse(init.body).url.slice(19);
    sent.push(repo);
    if (!refuse.includes(repo)) on.add(repo);
    return Response.json({});
  };
  return { sent, opts: { fetchFn, now: NOW, base: 'https://r.test', log: () => {} } };
}

test('a repo in a pull request is on Ranker at once, also when it is too small for the list', async () => {
  const before = page([row('a/a', 'Works.')]);
  const ok = world(), small = world({ stars: { 'b/b': 3 } }), md = page([row('a/a', 'Works.'), row('b/b', 'Works.')]);
  expect(await checkNew(md, before, ok.opts)).toEqual([]);
  expect(ok.sent).toEqual(['b/b']);
  const bad = (await checkNew(md, before, small.opts)).join('\n');
  expect(small.sent).toEqual(['b/b']);
  expect(bad).toContain('has 3 stars');
  expect(bad).toContain('https://ranker.flisk.si/p/b-b');
});

test('one pull request from outside adds one repo, and more are not sent to Ranker', async () => {
  const w = world(), before = page([row('a/a', 'Works.')]), md = page([row('a/a', 'Works.'), row('b/b', 'Works.'), row('c/c', 'Works.')]);
  expect((await checkNew(md, before, w.opts)).join()).toContain('one repo in each');
  expect(w.sent).toEqual([]);
  expect(await checkNew(md, before, { ...w.opts, member: true })).toEqual([]);
});

test('in a full topic the repo with the fewest stars makes room', async () => {
  const rows = Array.from({ length: PER_TOPIC }, (_, i) => row(`a/r${String(i).padStart(2, '0')}`, 'Works.')), before = page(rows), md = page([...rows, row('b/b', 'Works.')]);
  expect(await checkNew(before, before, world().opts)).toEqual([]);
  expect((await checkNew(md, before, world({ stars: { 'a/r07': 120 } }).opts)).join()).toContain('Take out the line of a/r07');
  expect((await checkNew(md, before, world({ stars: { 'b/b': 110 } }).opts)).join()).toContain('have more stars');
  const swap = (out) => page([...rows.filter((r) => !r.includes(out)), row('b/b', 'Works.')]);
  expect(await checkNew(swap('a/r07'), before, world({ stars: { 'a/r07': 120 } }).opts)).toEqual([]);
  expect(await checkNew(swap('a/r07'), before, world({ stars: { 'a/r07': 120, 'b/b': 110 } }).opts)).toEqual([`"${TOPICS[0]}" is full, and the other ${PER_TOPIC} repos there have more stars than b/b`, 'put the line of a/r07 back', 'Good news: b/b is on Ranker already, with its rank and badge: https://ranker.flisk.si/p/b-b']);
  const wrong = (await checkNew(swap('a/r08'), before, world({ stars: { 'a/r07': 120 } }).opts)).join();
  expect(wrong).toContain('Take out the line of a/r07');
  expect(wrong).toContain('put the line of a/r08 back');
});

test('when Ranker does not answer, the other problems are still said', async () => {
  const w = world({ stars: { 'b/b': 3 } }), fetchFn = async (url, init) => { if (init?.method === 'POST') throw new Error('down'); return w.opts.fetchFn(url, init); };
  const bad = (await checkNew(page([row('a/a', 'Works.'), row('b/b', 'Works.')]), page([row('a/a', 'Works.')]), { ...w.opts, fetchFn })).join();
  expect(bad).toContain('has 3 stars');
  expect(bad).toContain('could not be put on Ranker');
});

test('only the new repos are asked about, also when README.md had no list before', () => {
  expect(added(page([row('a/a', 'Works.'), row('b/b', 'Works.')]), page([row('A/a', 'Works.')])).map((e) => e.repo)).toEqual(['b/b']);
  expect(added(page([row('a/a', 'Works.')]), '# Old')).toHaveLength(TOPICS.length);
});

test('the whole list is on Ranker, or the job fails', async () => {
  const list = [{ repo: 'a/one' }, { repo: 'b/two' }], w = world({ has: ['a/one'] });
  expect(await submit(list, w.opts)).toEqual({ missing: 1, failed: [] });
  expect(w.sent).toEqual(['b/two']);
  // Ranker answered, but the repo is not there: for example another one has its address.
  expect(await submit(list, world({ has: ['a/one'], refuse: ['b/two'] }).opts)).toEqual({ missing: 1, failed: ['b/two'] });
});
