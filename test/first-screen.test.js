import { test, expect } from 'bun:test';
import { home } from '../src/page.js';

const row = { rank: 1, slug: 'a-b', repo: 'a/b', name: 'B', tagline: 'x', topics: 'cli', language: 'Go', license: 'MIT', stars: 5, forks: 0, gain: 1 };
const at = (html, s) => { const i = html.indexOf(s); expect([s, i > 0]).toEqual([s, true]); return i; };

test('the products come before the totals, and the filters are folded (docs/adr/0005)', () => {
  const html = home([row], 'daily');
  expect(at(html, 'id="rank-rows"')).toBeLessThan(at(html, '<div class="stats">'));
  const fold = html.slice(at(html, '<details class="fold" id="ff">'), at(html, 'id="rank-rows"'));
  for (const s of ['id="fl"', 'id="fs"', 'id="fv"', 'data-cat="cli"']) at(fold, s);
  expect(html).toContain('<p id="fst" class="fst" hidden>');
});

test('the page of awesome lists shows its own switch', () => {
  expect(home([row], 'daily', [], [], true)).toContain('<details class="fold" id="ff" open>');
});
