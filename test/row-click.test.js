import { test, expect } from 'bun:test';
import { rowHtml } from '../src/page.js';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/page.js', import.meta.url), 'utf8');

test('only links inside a ranking row sit above the row link', () => {
  const lifted = [...css.matchAll(/([^{}\n]*\.row\[data-t\][^{}]*)\{[^{}]*z-index:1[^{}]*\}/g)].map((m) => m[1]);
  expect(lifted.length).toBeGreaterThan(0);
  for (const selector of lifted.flatMap((s) => s.split(','))) expect(selector.trim()).toMatch(/ a(\.[\w-]+)?$/);
});

test('a ranking row has one link to the product', () => {
  const html = rowHtml({ slug: 'a-b', repo: 'a/b', name: 'b', tagline: 'x', rank: 1, stars: 1, forks: 0, gain: 0 }, [], [], 'daily');
  expect(html.match(/<b><a href=/g)).toHaveLength(1);
});
