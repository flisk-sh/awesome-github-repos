// Sign-in goes through login.flisk.si (flisk-sh/login) with the session file that every Flisk site shares (src/flisk-session.js).
// The name and GitHub number are kept in a signed cookie. No password, no GitHub token stored.
import { fliskSession } from './flisk-session.js';

export const auth = fliskSession({ slug: 'ranker', days: 30 });

// The shared file needs the site's address. A copy that does not set it uses the address of the request.
const siteOf = (env, req) => (env.PUBLIC_ORIGIN ? env : { ...env, PUBLIC_ORIGIN: new URL(req.url).origin });
const redirect = (location) => new Response(null, { status: 302, headers: { location, 'cache-control': 'no-store' } });

/** { login, id } of the signed-in person, or null. */
export const userOf = (req, env, now) => (env.SESSION_SECRET ? auth.read(req, siteOf(env, req), now) : null);
/** Does this request carry a session cookie of ours? Then its page is not one for everybody. */
export const hasSession = (req) => /(?:^|;\s*)(?:__Host-)?flisk_ranker=/.test(req.headers.get('cookie') || '');

export async function authRoute(req, env, now) {
  const u = new URL(req.url), site = siteOf(env, req);
  if (u.pathname === '/auth/start' || u.pathname === '/login') // /login is the old address
    return auth.start(req, site, { next: '/submit' });
  if (u.pathname === '/auth/done') {
    const { user, next } = await auth.done(req, site, now);
    return user && env.SESSION_SECRET ? auth.finish(site, user, next, now) : new Response('Sign-in did not work. Go back and try again.', { status: 400 });
  }
  if (u.pathname === '/auth/signout' || u.pathname === '/logout') { // /logout is the old address
    // A page that was opened as one account does not sign out another that was switched to later (flisk-sh/connectors ADR 0133, rule 3).
    const as = u.searchParams.get('as'), who = as && await userOf(req, env, now);
    if (who && String(who.id) !== as) return redirect('/');
    const res = redirect('/');
    res.headers.append('set-cookie', auth.signOut(site));
    return res;
  }
  return null;
}
