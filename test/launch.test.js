import { test, expect } from 'bun:test';
import { home, live, compare, badges } from '../src/page.js';
import { withoutMoved } from '../src/view.js';
import { handle } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';

const rows = ['a', 'b'].map((n, i) => ({ slug: `o-${n}`, repo: `o/${n}`, name: n, tagline: 't', stars: 10, forks: 1, gain: 1, rank: i + 1 }));
const post = (slug, n) => ({ slug, source: 'Bluesky', url: `https://bsky.app/${slug}/${n}`, text: `post ${n}`, author: '@x', at: Date.now() - n });
const ments = [post('o-a', 1), post('o-a', 2), post('o-a', 3), post('o-b', 4)];

test('no page advertises something that is not built', () => {
  for (const html of [home(rows, 'daily', [], ments), live(rows, ments), compare(rows, [], rows, {}, []), badges(rows, 'https://r.si')]) {
    expect(html.replace(/<style>[\s\S]*?<\/style>/, '')).not.toMatch(/coming soon|class="pill soon"|: soon/i);
  }
});

test('an open page asks for new mentions once a minute, because each answer uses the daily limit', () => {
  expect(home(rows, 'daily')).toContain('setInterval(tick,60000)');
});

test('the short list at home shows each product once, also after a refresh', async () => {
  const card = home(rows, 'daily', [], ments).split('id="lm">')[1];
  expect(card.match(/post \d/g)).toEqual(['post 1', 'post 4']);
  const env = { DB: fakeD1() };
  for (const m of ments) env.DB.raw.run('INSERT INTO mentions (url, slug, source, text, author, at) VALUES (?,?,?,?,?,?)', [m.url, m.slug, m.source, m.text, m.author, m.at]);
  const ask = async (q) => (await (await handle(new Request(`https://r.si/api/mentions?${q}`), env, {})).json()).items.map((x) => x.slug);
  expect(await ask('limit=10&each=1')).toEqual(['o-a', 'o-b']);
  expect(await ask('limit=10')).toHaveLength(4);
});

test('a source button on the live page names the source as the posts do, so the filter finds them', () => {
  const html = live(rows, ments);
  expect(html).toContain('data-src="Bluesky"');
  expect(html).toContain('data-s="Bluesky"');
});

test('a repo listed under its old and its new name counts once', () => {
  const list = [{ slug: 'old-x', repo: 'old/x' }, { slug: 'new-x', repo: 'New/x' }, { slug: 'gone-y', repo: 'gone/y' }, { slug: 'c-z', repo: 'c/z' }];
  const names = { 'old-x': 'new/X', 'new-x': 'New/x', 'gone-y': 'elsewhere/y' };
  expect(withoutMoved(list, names).map((p) => p.slug)).toEqual(['new-x', 'gone-y', 'c-z']);
  expect(withoutMoved(list)).toHaveLength(4);
});
