// The lookup match for /api/lookup: which products answer a text query, best first. Pure, no I/O.
// rows: [{ slug, name, repo, tagline, topics: "a,b", stars, ... }] (the catalog, as ranked rows).
export const LOOKUP_LIMIT = 3;

// The words of q, lowercased, from at most its first 60 characters. Empty when q is shorter than 2 characters.
export function lookupWords(q) {
  const s = String(q ?? '').slice(0, 60).trim().toLowerCase();
  if (s.length < 2) return [];
  return s.split(/\s+/).filter(Boolean);
}

// A product matches when every word is a substring of one of its name, slug, repo, tagline or topics,
// or when any single word equals its name or slug exactly ("kiro amazon install" finds Kiro).
// Exact name/slug matches rank first, then by stars, then by slug.
export function lookup(q, rows, limit = LOOKUP_LIMIT) {
  const words = lookupWords(q);
  if (!words.length) return [];
  const hits = [];
  for (const r of rows) {
    const name = String(r.name || '').toLowerCase();
    const slug = String(r.slug || '').toLowerCase();
    const fields = [name, slug, String(r.repo || '').toLowerCase(), String(r.tagline || '').toLowerCase(),
      ...String(r.topics || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)];
    const everyWord = words.every((w) => fields.some((f) => f.includes(w)));
    const exactWord = words.some((w) => w === name || w === slug);
    if (!everyWord && !exactWord) continue;
    hits.push({ r, exact: exactWord || words.join(' ') === name || words.join(' ') === slug });
  }
  hits.sort((a, b) => (b.exact - a.exact) || ((b.r.stars | 0) - (a.r.stars | 0)) || (a.r.slug < b.r.slug ? -1 : a.r.slug > b.r.slug ? 1 : 0));
  return hits.slice(0, limit).map(({ r }) => r);
}

/**
 * The catalog as text for /api/lookup, one product a line, most stars first (docs/adr/0016). A request reads only the lines that can match,
 * where parsing the whole view took more CPU than the free plan allows. rows: ranked rows without the awesome lists.
 */
export const lookupText = (rows, passed = []) => {
  const ok = new Set(passed);
  return [...rows].sort((a, b) => ((b.stars | 0) - (a.stars | 0)) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .map((r) => JSON.stringify([r.slug, r.name, r.repo, r.tagline || '', r.homepage || '', r.topics || '', r.stars | 0, r.verified ? 1 : 0, ok.has(r.slug) ? 1 : 0])).join('\n');
};
export const lookupLines = (text) => ({ raw: text.split('\n'), low: text.toLowerCase().split('\n') });

/** What `lookup` finds in the rows of that text, as [{ row, passed }]. `blocked(row)` leaves out what was blocked after the text was made. */
export function lookupIn({ raw, low }, q, blocked = () => false, limit = LOOKUP_LIMIT) {
  const words = lookupWords(q), inJson = words.map((w) => JSON.stringify(w)), parts = inJson.map((w) => w.slice(1, -1));
  if (!words.length) return [];
  const rows = [];
  let plain = 0;
  for (let i = 0; i < low.length; i++) {
    // a word that is a whole name or slug goes first whatever its stars; of the others, the first few that match are the ones with most stars
    const exact = inJson.some((w) => low[i].includes(w));
    if (!exact && (plain >= limit || !parts.every((w) => low[i].includes(w)))) continue;
    const [slug, name, repo, tagline, homepage, topics, stars, verified, passed] = JSON.parse(raw[i]);
    const row = { slug, name, repo, tagline, homepage, topics, stars, verified, passed };
    if (!lookup(q, [row]).length || blocked(row)) continue;
    rows.push(row);
    plain++;
  }
  return lookup(q, rows, limit);
}

// The public shape of one match. `passed`: the products that are "recommended" in catalog.json (docs/adr/0007). One that was not checked yet is "listed".
export const lookupRow = (r, passed = []) => ({
  slug: r.slug,
  name: r.name,
  repo: r.repo,
  tagline: r.tagline || '',
  homepage: r.homepage || '',
  topics: String(r.topics || '').split(',').map((t) => t.trim()).filter(Boolean),
  stars: r.stars | 0,
  verified: !!r.verified,
  gate: passed.includes(r.slug) ? 'recommended' : 'listed',
});
