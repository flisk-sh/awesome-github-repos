// What other Flisk sites may recommend (docs/adr/0007). Ranker lists anything real; a product is "recommended" only when no
// rule below speaks against it, and "blocked" only when a person wrote it into gate.json. A word or a number never blocks by itself.
import lists from './gate.json';

const WORDS = /\b(casino|gambling|betting|sportsbook|airdrop|presale|seed phrase|wallet drainer|drainer|keygen|crack|cracked|porn|nsfw|aimbot|wallhack|free robux)\b|博彩|赌场|娱乐城/i;
const DAY = 864e5, NEW_DAYS = 14;
// "owner/Repo" in gate.json is found however it is written.
const listed = (list, repo) => { const want = String(repo || '').toLowerCase(), key = Object.keys(list || {}).find((k) => k.toLowerCase() === want); return key === undefined ? undefined : list[key]; };

export const isBlocked = (repo, gate = lists) => listed(gate.block, repo) !== undefined;
export const withoutBlocked = (products, gate = lists) => products.filter((p) => !isBlocked(p.repo, gate));

/** The word that sends a product to a person to look at, or ''. */
export function reviewWord(p) {
  const text = [p.repo, p.name, p.tagline, p.topics, p.homepage].join(' ').replace(/[-_,/.]+/g, ' ');
  return WORDS.exec(text)?.[0].toLowerCase() || '';
}

/**
 * {state: 'recommended' | 'listed' | 'blocked', reasons: [...]}. `info` is what GitHub says about the repo today
 * ({fork, archived, created}); without it a repo stays 'listed'.
 */
export function judge(p, info, { now = Date.now(), gate = lists } = {}) {
  const blocked = listed(gate.block, p.repo);
  if (blocked !== undefined) return { state: 'blocked', reasons: [String(blocked)] };
  if (listed(gate.allow, p.repo) !== undefined) return { state: 'recommended', reasons: [] };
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
