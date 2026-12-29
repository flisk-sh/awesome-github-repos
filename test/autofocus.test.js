// A visitor can type as soon as the page opens. One input a page, or the page would jump.
import { expect, test } from 'bun:test';
import { home, submit } from '../src/page.js';

const focused = (html) => html.match(/<[^>]*\sautofocus[\s>]/g) ?? [];

test('the link box on /submit has the cursor when the page opens', () => {
  for (const html of [submit(), submit('me', 'https://github.com/a/b', 'fr')]) {
    expect(focused(html)).toHaveLength(1);
    expect(html).toMatch(/<input id="u"[^>]* autofocus>/);
  }
});

test('the search box has it on the front page', () => {
  const html = home([], 'weekly', [], [], false, 'en');
  expect(focused(html)).toHaveLength(1);
  expect(html).toContain('<input id="q" autofocus ');
});
