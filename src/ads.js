// One card from the free exchange ads.flisk.si, in the marked box beside the list (docs/adr/0003). The answer is the same for everybody and is
// kept in the Cache API: an hour, or ten minutes when it was no good. It can never hold up or break the page: any failure means no card.
const KEY = 'https://ranker.flisk.si/__ads';
const WAIT = 1000, KEEP = 3600, KEEP_NOTHING = 600;

const words = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const https = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? u : null; } catch { return null; } };

// Another server wrote this, so each field is checked. The picture must come from the exchange: a partner's server never sees our visitors.
function parse(c, origin) {
  const link = https(c?.link), image = https(c?.image), report = https(c?.report);
  const card = { title: words(c?.title, 60), text: words(c?.text, 140), by: words(c?.by, 100), label: words(c?.label, 20) };
  if (!link || image?.origin !== origin || !card.title || !card.text || !card.by || !card.label) return null;
  return { ...card, link: link.href, image: image.href, report: report?.origin === origin ? report.href : null };
}

async function answer(url, fetch, cache) {
  const kept = await Promise.resolve(cache?.match(KEY)).then((r) => r?.json()).catch(() => null);
  if (kept) return kept;
  let got = { cards: [], own: null }, good = false;
  try {
    const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'flisk-ranker/1.0' }, signal: AbortSignal.timeout(WAIT) });
    if (res.ok) {
      const body = await res.json(), { origin } = new URL(url);
      got = { cards: (Array.isArray(body.cards) ? body.cards : []).slice(0, 20).map((c) => parse(c, origin)).filter(Boolean), own: parse(body.own, origin) };
      good = true;
    }
  } catch { /* no card */ }
  await Promise.resolve(cache?.put(KEY, Response.json(got, { headers: { 'cache-control': `public, max-age=${good ? KEEP : KEEP_NOTHING}` } }))).catch(() => {});
  return got;
}

/** Every partner has the same chance; ours when there is none. Null without an address or an answer. */
export async function partnerCard({ url, fetch, cache, random = Math.random }) {
  if (!url) return null;
  const { cards, own } = await answer(url, fetch, cache);
  return cards[Math.floor(random() * cards.length)] ?? own;
}
