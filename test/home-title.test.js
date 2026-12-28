import { expect, test } from 'bun:test';
import { home } from '../src/page.js';

test('the front page title names Flisk in every language', () => {
  for (const lang of ['en', 'fr', 'zh']) {
    expect(home([], 'weekly', [], [], false, lang)).toContain('<title>Flisk Ranker</title>');
  }
});
