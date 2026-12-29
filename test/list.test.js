import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { KINDS } from '../src/kinds.js';
import { added, problemOf, readList, row, submit, TOPICS } from '../scripts/list.mjs';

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

test('GitHub decides if a new repo can be added', async () => {
  const ok = { full_name: 'a/b', fork: false, archived: false, license: { spdx_id: 'MIT' } };
  const ask = (g, status = 200) => problemOf('a/b', { fetchFn: async () => Response.json(g, { status }) });
  expect(await ask(ok)).toBe('');
  expect(await ask({}, 404)).toContain('no public repo');
  expect(await ask({ ...ok, full_name: 'c/d' })).toContain('c/d');
  expect(await ask({ ...ok, fork: true })).toContain('fork');
  expect(await ask({ ...ok, archived: true })).toContain('archived');
  expect(await ask({ ...ok, license: null })).toContain('license');
  await expect(ask({}, 403)).rejects.toThrow('403');
});

test('only the new repos are asked about, also when README.md had no list before', () => {
  expect(added(page([row('a/a', 'Works.'), row('b/b', 'Works.')]), page([row('A/a', 'Works.')])).map((e) => e.repo)).toEqual(['b/b']);
  expect(added(page([row('a/a', 'Works.')]), '# Old')).toHaveLength(TOPICS.length);
});

test('after the merge, the repos that Ranker does not have are submitted', async () => {
  const sent = [];
  const fetchFn = async (url, init) => (url.endsWith('/api/repos') ? Response.json([{ repo: 'A/one' }]) : (sent.push(JSON.parse(init.body).url), Response.json({})));
  expect(await submit([{ repo: 'a/One' }, { repo: 'b/two' }], { fetchFn, base: 'https://r.test', log: () => {} })).toEqual({ missing: 1, sent: 1, failed: 0 });
  expect(sent).toEqual(['https://github.com/b/two']);
});
