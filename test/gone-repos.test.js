// A repo that is gone was asked again every hour (some 600 failed GitHub calls a day on 2026-12-26) and filled the run's 28 places.
import { expect, test } from 'bun:test';
import { snapshot } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';

const NOW = Date.parse('2026-12-27T10:00:00Z'), HOUR = 36e5;
const ok = (stars) => Response.json({ full_name: 'a/ok', name: 'ok', stargazers_count: stars });
function world(answers) {
  const env = { DB: fakeD1() }, asked = [];
  for (const repo of Object.keys(answers)) env.DB.raw.run('INSERT INTO products (slug, repo, name, created) VALUES (?,?,?,?)', [repo.replace('/', '-'), repo, repo, NOW]);
  const at = (now) => ({ now: () => now, fetch: async (u) => { const repo = String(u).split('/repos/')[1]; asked.push(repo); return answers[repo](); } });
  return { env, asked, at };
}

test.each([
  ['deleted', () => new Response('{}', { status: 404 })],
  ['taken down by law', () => new Response('{}', { status: 451 })],
  ['blocked by GitHub', () => Response.json({ message: 'Repository access blocked', block: { reason: 'tos' } }, { status: 403 })],
  ['archived', () => Response.json({ stargazers_count: 1, archived: true })],
])('a repo that is %s is asked once a day, not every hour', async (_name, answer) => {
  const { env, asked, at } = world({ 'a/gone': answer, 'a/ok': () => ok(5) });
  expect(await snapshot(env, at(NOW))).toBe(1);
  await snapshot(env, at(NOW + HOUR));
  expect(asked.filter((r) => r === 'a/gone')).toHaveLength(1);
  await snapshot(env, at(NOW + 24 * HOUR));
  expect(asked.filter((r) => r === 'a/gone')).toHaveLength(2);
  expect(env.DB.raw.query("SELECT day FROM days WHERE day LIKE 'gone-%'").all()).toEqual([{ day: 'gone-2026-12-28-a-gone' }]);
});

test.each([
  ['a rate limit', () => Response.json({ message: 'API rate limit exceeded' }, { status: 403 })],
  ['an error at GitHub', () => new Response('', { status: 502 })],
])('after %s the repo is asked again the next hour', async (_name, answer) => {
  const { env, asked, at } = world({ 'a/busy': answer });
  await snapshot(env, at(NOW));
  await snapshot(env, at(NOW + HOUR));
  expect(asked).toHaveLength(2);
});

test('28 gone repos do not keep a living one from its numbers', async () => {
  const gone = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [`a/gone${i}`, () => new Response('{}', { status: 404 })]));
  const { env, at } = world({ ...gone, 'a/ok': () => ok(5) });
  const first = await snapshot(env, at(NOW));
  expect(first + (await snapshot(env, at(NOW + HOUR)))).toBe(1);
});
