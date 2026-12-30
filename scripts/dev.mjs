// Local preview: the real Worker code on bun:sqlite with a fake GitHub.
// bun scripts/dev.mjs  ->  http://localhost:8820
import { handle } from '../src/index.js';
import { fakeD1 } from '../test/fake-d1.js';
import { fakeGithub } from '../test/fixtures.js';

const repos = { 'acme/runner': { stars: 42000 }, 'acme/pagewind': { stars: 3100 }, 'acme/quill': { stars: 480 }, 'acme/agent-skills': { stars: 1200 }, 'acme/tidal': { stars: 35 }, 'acme/spark': { stars: 6 } };
// A made-up card in the marked box; nothing is read from the internet.
const ADS_URL = 'https://ads.flisk.si/api/place/ranker-side';
const sample = { title: 'SAMPLE partner', text: 'Made up for the preview.', link: 'https://partner.example/', image: 'https://ads.flisk.si/course.png', by: 'partner.example', label: 'Partner', report: 'https://ads.flisk.si/report?card=1' };
const env = { DB: fakeD1(), SUBMITS_PER_DAY: '1000', ADS_URL };
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const gains = { runner: 310, pagewind: 220, quill: 90, 'agent-skills': 140, tidal: 12, spark: 1 };
for (const [name, g] of Object.entries(gains)) {
  const repo = `acme/${name}`, slug = `acme-${name}`, s = repos[repo].stars;
  env.DB.raw.run('INSERT INTO products (slug, repo, name, tagline, homepage, license, language, topics, verified, created) VALUES (?,?,?,?,?,?,?,?,?,?)', [slug, repo, name, 'A sample product, made up for the preview.', '', 'MIT', 'TypeScript', '', name === 'runner' ? 1 : 0, Date.now()]);
  env.DB.raw.run('INSERT INTO snapshots VALUES (?,?,?,0)', [slug, day(1), s - g]);
  env.DB.raw.run('INSERT INTO snapshots VALUES (?,?,?,0)', [slug, day(0), s]);
}
const github = fakeGithub(repos);
const deps = { fetch: async (u, init) => (String(u) === ADS_URL ? Response.json({ cards: [sample] }) : github(u, init)) };
const port = Number(process.env.PORT) || 8820;
// Cloudflare answers the files in public/ itself; the home page needs this one.
Bun.serve({ port, fetch: (req) => new URL(req.url).pathname === '/voice-mic.js' ? new Response(Bun.file(new URL('../public/voice-mic.js', import.meta.url))) : handle(req, env, deps) });
console.log(`ranker dev on http://localhost:${port}`);
