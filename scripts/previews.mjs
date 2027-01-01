// No card without a picture (docs/adr/0014). A row whose own picture is missing or does not load gets a screenshot of
// its page, kept by Ranker at /preview/<key>.jpg. The same for the entries of Games and Websites that have none.
import { createHash } from 'node:crypto';

const UA = { 'user-agent': 'flisk-ranker (https://ranker.flisk.si)' };
const GAMES = 'https://games.flisk.si/catalog.json';
const SITES = 'https://raw.githubusercontent.com/flisk-sh/awesome-ai-built-websites/main/data/sites.json';
const SITE_SHOT = (id) => `https://websites.flisk.si/shots/${id}.jpg`;

/** Whether an address answers with a picture. */
export async function works(url, { fetch: f = fetch } = {}) {
  if (!url) return false;
  const res = await f(url, { headers: UA, signal: AbortSignal.timeout(15000) }).catch(() => null);
  return Boolean(res?.ok && /^image\//.test(res.headers.get('content-type') || '') && (await res.arrayBuffer().catch(() => new ArrayBuffer(0))).byteLength > 1000);
}

const text = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function coverPage(title, url) {
  const hue = createHash('sha256').update(url).digest()[0] * 360 / 256;
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;width:1280px;height:720px;box-sizing:border-box;padding:90px;display:flex;flex-direction:column;justify-content:flex-end;gap:28px;overflow:hidden;color:#fff;font-family:system-ui,sans-serif;background:linear-gradient(135deg,hsl(${hue} 55% 34%),hsl(${(hue + 70) % 360} 60% 14%))">
<div style="font-size:92px;font-weight:800;line-height:1.08;overflow-wrap:anywhere;max-height:400px;overflow:hidden">${text(title)}</div><div style="font-size:40px;opacity:.75">${text(new URL(url).hostname)}</div>`;
}

/** Screenshots with the runner's Chrome. The pages are other people's, so the browser gets none of this job's secrets. */
export async function chrome() {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome', env: {}, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.5, acceptDownloads: false });
  const shoot = async (url) => {
    const page = await context.newPage();
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    try {
      // A page that never finishes loading can still be drawn.
      const res = await page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch(() => null);
      if (res && res.status() >= 400) return null;
      // A scene or a game draws after it loads. While the picture stays flat, wait again, then click once.
      for (let turn = 0; turn < 3; turn++) {
        await page.waitForTimeout(turn ? 8000 : 6000);
        // A check for robots or a parked address is not a picture of the page.
        if (/just a moment|attention required|deployment paused|site not found/i.test(await page.title())) return null;
        const shot = await page.screenshot({ type: 'jpeg', quality: 72, timeout: 90000 });
        if (shot.length > 3000) return shot; // a smaller one is a flat colour
        if (turn === 1) await page.mouse.click(640, 360).catch(() => {});
      }
      return null;
    } catch { return null; } finally { await page.close().catch(() => {}); }
  };
  // Where a page will not be pictured (a check for robots), a drawn cover with its name stands in.
  const cover = async (title, url) => {
    const page = await context.newPage();
    try {
      await page.setContent(coverPage(title, url));
      return await page.screenshot({ type: 'jpeg', quality: 80, timeout: 90000 });
    } catch (e) { console.error(`cover of ${url}: ${e.message}`); return null; } finally { await page.close().catch(() => {}); }
  };
  return { shoot, cover, close: () => browser.close() };
}

/** Takes the picture of one page and gives it to Ranker: its address there, or '' when the page cannot be pictured. */
export async function keep(key, url, { site, token, shoot, deps = {} }, draw = () => shoot(url)) {
  const shot = await draw();
  if (!shot) return '';
  const res = await (deps.fetch || fetch)(`${site}/api/preview?key=${key}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, ...UA }, body: shot });
  if (!res.ok) throw new Error(`ranker answered ${res.status} to a preview`);
  return `${site}/preview/${key}.jpg`;
}

const few = async (list, work) => {
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (next < list.length) await work(list[next++]); }));
};

/** The list with a picture on every row that loads. A row that cannot have one is left out. */
export async function previewed(list, ctx) {
  const rows = async (part) => {
    await few(part, async (x) => {
      if (await works(x.image, ctx.deps)) return;
      x.image = await keep(`find-${createHash('sha256').update(x.url).digest('hex').slice(0, 24)}`, x.url, ctx);
    });
    return part.filter((x) => x.image);
  };
  return { items: await rows(list.items), more: await rows(list.more) };
}

/** Pictures for the entries of Games (game-<id>) and Websites (site-<id>) that have none, or one that no longer loads. */
export async function catalogs(ctx) {
  const f = ctx.deps?.fetch || fetch;
  const read = async (url) => {
    const res = await f(url, { headers: UA, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    const body = await res.json();
    return Array.isArray(body) ? body : body.games || [];
  };
  const todo = [
    ...(await read(GAMES)).map((g) => ({ key: `game-${g.id}`, url: g.url, title: g.title || g.name || g.id, has: [g.thumb && new URL(g.thumb, GAMES).href] })),
    ...(await read(SITES)).map((s) => ({ key: `site-${s.id}`, url: s.url, title: s.title || s.name || s.id, has: [s.preview, SITE_SHOT(s.id)] })),
  ];
  const none = [];
  await few(todo, async (x) => {
    for (const image of x.has) if (await works(image, ctx.deps)) return;
    if (await keep(x.key, x.url, ctx)) return;
    none.push(x);
  });
  // Covers are drawn one at a time once the heavy pages are closed: beside them, a cover could time out.
  const bare = [];
  for (const x of none) if (!ctx.cover || !(await keep(x.key, x.url, ctx, () => ctx.cover(x.title, x.url)))) bare.push(x.key);
  return { checked: todo.length, none: none.map((x) => x.key), bare };
}
