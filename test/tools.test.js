import { describe, expect, test } from 'bun:test';
import { PER_RUN, run, SOURCE } from '../scripts/tools.mjs';

const fake = ({ entries, listed = [], status = () => 200 }) => {
  const sent = [];
  const fetchFn = async (url, init) => {
    if (url === SOURCE) return Response.json(entries);
    if (url.endsWith('/api/repos')) return Response.json(listed.map((repo) => ({ repo })));
    const repo = JSON.parse(init.body).url.replace('https://github.com/', '');
    sent.push(repo);
    return new Response('{}', { status: status(repo) });
  };
  return { sent, opts: { fetchFn, base: 'http://x', log: () => {} } };
};
const tool = (repo) => ({ kind: 'tool', repo });

describe('Flisk Tools seeder', () => {
  test('submits the unlisted repos of apps and tools, not of skills', async () => {
    const f = fake({ entries: [tool('a/one'), tool('A/One'), tool('b/two'), { kind: 'skill', repo: 'c/skills' }, tool('not a repo'), { kind: 'app' }], listed: ['B/Two'] });
    expect(await run({ ...f.opts, hour: 0 })).toEqual({ missing: 1, added: 1, failed: 0 });
    expect(f.sent).toEqual(['A/One']);
  });

  test('takes a few each hour and moves on, so failing repos do not hold up the rest', async () => {
    const entries = Array.from({ length: PER_RUN * 2 + 5 }, (_, i) => tool(`o/r${i}`));
    const seen = new Set();
    for (let hour = 0; hour < 3; hour++) {
      const f = fake({ entries, status: () => 422 });
      expect((await run({ ...f.opts, hour })).failed).toBe(PER_RUN);
      f.sent.forEach((r) => seen.add(r));
    }
    expect(seen.size).toBe(entries.length);
  });

  test('stops at the day\'s cap and fails loudly without a catalog', async () => {
    const f = fake({ entries: [tool('a/one'), tool('b/two')], status: () => 429 });
    await run({ ...f.opts, hour: 0 });
    expect(f.sent).toHaveLength(1);
    await expect(run({ fetchFn: async () => new Response('', { status: 404 }) })).rejects.toThrow('404');
  });
});
