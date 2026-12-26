import { describe, expect, test } from 'bun:test';
import { partnerCard } from '../src/ads.js';
import { handle } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';

const ADS_URL = 'https://ads.flisk.si/api/place/ranker-side';
const card = (n, over = {}) => ({ title: `Site ${n}`, text: 'A line', link: `https://${n}.example/`, image: 'https://ads.flisk.si/i/1', by: `${n}.example`, label: 'Partner', report: 'https://ads.flisk.si/report?card=1', ...over });
const own = card('own', { label: 'From Flisk', report: undefined });
const page = async (make, path = '/', env = { ADS_URL }) => {
  const asked = [];
  const res = await handle(new Request('https://ranker.flisk.si' + path), { DB: fakeD1(), ...env }, { fetch: async (u) => { asked.push(String(u)); return make(); } });
  const text = await res.text();
  return { status: res.status, asked, text, box: /<(aside|div) class="spon[\s\S]*?<\/\1>/.exec(text)?.[0] ?? '' };
};

describe('the partner card in the marked box', () => {
  test('it is labelled, sponsored, one link over the whole box, and not in the list', async () => {
    const { box, text } = await page(() => Response.json({ cards: [card('a')], own }));
    expect(box).toContain('Site a');
    expect(box).toContain('Partner &middot; a.example');
    expect(box).toContain('Nobody paid for it, and it never changes a rank.');
    expect(box).toContain('rel="sponsored noopener"');
    expect(text).toContain(".spon.ad b a:after{content:'';position:absolute;inset:0}");
    expect(text).toContain('.spon.ad .rep{position:relative;z-index:1');
    expect(text.slice(text.indexOf('id="rank-rows"'), text.indexOf('<div class="b">'))).not.toContain('Site a');
  });
  test('ours shows when there is no partner, also in French and Chinese', async () => {
    expect((await page(() => Response.json({ cards: [], own }))).box).toContain('From Flisk');
    expect((await page(() => Response.json({ cards: [], own }), '/fr/')).box).toContain('De Flisk');
    expect((await page(() => Response.json({ cards: [], own }), '/zh/')).box).toContain('来自 Flisk');
  });
  test('the box is as before when the exchange is down, has no such place or sends something else', async () => {
    for (const make of [() => { throw new Error('down'); }, () => Response.json({ error: 'No such place.' }, { status: 404 }), () => new Response('<html>'), () => Response.json({ cards: [null, card('a', { link: 'javascript:alert(1)' }), card('b', { image: 'https://b.example/i.png' })] })]) {
      const { status, box } = await page(make);
      expect(status).toBe(200);
      expect(box).toContain('SPONSOR SLOT');
    }
  });
  test('without an address nobody is asked, and other pages never ask', async () => {
    expect((await page(() => Response.json({ cards: [card('a')], own }), '/', {})).asked).toEqual([]);
    expect((await page(() => Response.json({ cards: [card('a')], own }), '/badges')).asked).not.toContain(ADS_URL);
  });
  test('text from a partner is escaped', async () => {
    for (const k of ['title', 'text', 'by', 'label']) expect((await page(() => Response.json({ cards: [card('a', { [k]: '<img onerror=x>' })], own }))).box, k).toContain('&lt;img onerror');
  });
  test('many visits ask once, and every partner has the same chance', async () => {
    const kept = new Map(); let asked = 0;
    const cache = { match: async (k) => kept.get(k)?.clone(), put: async (k, r) => { kept.set(k, r); } };
    const fetch = async () => { asked++; return Response.json({ cards: ['a', 'b', 'c'].map((n) => card(n)), own }); };
    const by = async (r) => (await partnerCard({ url: ADS_URL, fetch, cache, random: () => r })).by;
    expect([await by(0), await by(0.5), await by(0.99)]).toEqual(['a.example', 'b.example', 'c.example']);
    expect(asked).toBe(1);
  });
});
