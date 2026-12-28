// What other Flisk sites may recommend (docs/adr/0007). Ranker lists anything real; a product is "recommended" only when no
// rule below speaks against it, and "blocked" only when a person said so. A word or a number never blocks by itself.
// Whom a person trusts or blocks is one list for all of Flisk, connectors.flisk.si/ethics/rules.json (flisk-sh/connectors ADR 0174).
// `ethics-rules.json` is a copy for when it cannot be read. The check, `ethics.js`, comes from flisk-sh/gel: never edit it here.
import COPY from './ethics-rules.json';
import { judge as placeOf, loadRules } from './ethics.js';

const WORDS = /\b(casino|gambling|betting|sportsbook|airdrop|presale|seed phrase|wallet drainer|drainer|keygen|crack|cracked|porn|nsfw|aimbot|wallhack|free robux)\b|博彩|赌场|娱乐城/i;
const DAY = 864e5, NEW_DAYS = 14;

let rules = COPY;
/** Reads the list, at most once in five minutes for each running Worker. It never fails. */
export async function readRules(fetchImpl, cache = globalThis.caches?.default) {
  rules = await loadRules(async (url, init) => {
    const kept = await cache?.match(url).catch(() => null);
    if (kept) return kept;
    const r = await fetchImpl(url, init);
    if (!r.ok) return r;
    const body = await r.text();
    await cache?.put(url, new Response(body, { headers: { 'cache-control': 'public, max-age=60' } })).catch(() => {});
    return new Response(body);
  }, COPY);
  return rules;
}

// A product that is only a website has the repo "site/example.com".
const sourceOf = (repo) => (String(repo).startsWith('site/') ? `https://${String(repo).slice(5)}/` : `github:${repo}`);
export const isBlocked = (p, gate = rules) => placeOf(sourceOf(p.repo), gate) === 'blocked' || placeOf(p.homepage, gate) === 'blocked';
export const withoutBlocked = (products, gate = rules) => products.filter((p) => !isBlocked(p, gate));
const seen = new WeakMap();
/** The catalog without what was blocked after it was built. The same copy each time, because rankings are kept for it. */
export function withoutBlockedNow(d) {
  if (seen.get(d)?.rules !== rules) { const products = withoutBlocked(d.products); seen.set(d, { rules, d: products.length === d.products.length ? d : { ...d, products } }); }
  return seen.get(d).d;
}

/** The word that sends a product to a person to look at, or ''. */
export function reviewWord(p) {
  const text = [p.repo, p.name, p.tagline, p.topics, p.homepage].join(' ').replace(/[-_,/.]+/g, ' ');
  return WORDS.exec(text)?.[0].toLowerCase() || '';
}

/**
 * {state: 'recommended' | 'listed' | 'blocked', reasons: [...]}. `info` is what GitHub says about the repo today
 * ({fork, archived, created}); without it a repo stays 'listed'.
 */
export function judge(p, info, { now = Date.now(), gate = rules } = {}) {
  if (isBlocked(p, gate)) return { state: 'blocked', reasons: [] };
  if (placeOf(sourceOf(p.repo), gate) === 'trusted') return { state: 'recommended', reasons: [] };
  const reasons = [], word = reviewWord(p);
  if (word) reasons.push(`word: ${word}`);
  if (String(p.repo).startsWith('site/')) reasons.push('website only');
  else if (!info) reasons.push('not checked');
  else {
    if (info.fork) reasons.push('fork');
    if (info.archived) reasons.push('archived');
    if (!(now - Date.parse(info.created) >= NEW_DAYS * DAY)) reasons.push('new repository');
  }
  if (!p.license) reasons.push('no license');
  if (!p.tagline) reasons.push('no description');
  if (p.stars >= 1000 && p.forks * 100 < p.stars) reasons.push('many stars, few forks');
  return { state: reasons.length ? 'listed' : 'recommended', reasons };
}
