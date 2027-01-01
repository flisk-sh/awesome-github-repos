# Ranker also scans for trending games and videos

- Status: Accepted (2026-12-31). The owner asked for scanners that find trending games and videos every day, then made clear where the finds go: "use Ranker as like a bot scanner", and add them to the games, the videos and the articles, "so whenever I open every new day games and videos, I always see something new".

## In short

- Ranker scans. It gets **no new tabs**: [games.flisk.si](https://games.flisk.si), [videos.flisk.si](https://videos.flisk.si) and [flisk.si/blog](https://flisk.si/blog) show the finds.
- They read `/api/v1/games` and `/api/v1/videos`, each with `items` and `more`.
- One scanner, [`scripts/media.mjs`](../../scripts/media.mjs), runs daily in GitHub Actions, without AI and without a key.

## Context

Ranker knew one thing that trends: GitHub repos. There is no scanner of ours for games or videos, so one has to take the numbers from somebody who counts them. What can be read, on 2026-12-31:

| Source | Gives | Catch |
| --- | --- | --- |
| [Hacker News search](https://hn.algolia.com/api) | Video links people voted up, and browser games their makers show | Mostly what programmers like |
| [media.ccc.de](https://media.ccc.de/public/events/recent) | Conference talks with view counts | Comes in waves, after a congress |
| [YouTube Data API](https://developers.google.com/youtube/v3/docs/videos/list) | Since July 2025 `mostPopular` holds only the [Music, Movies and Gaming charts](https://developers.google.com/youtube/data/revision_history) | A key; [no stored statistics past 30 days and no metrics of our own from them](https://developers.google.com/youtube/terms/developer-policies), so we could not rank by it |
| Twitch | Top games by viewers | An account and a client secret |
| Reddit, TikTok | Popular videos | Terms or access closed to this use |

## Decision

- **Games are browser games only** (changed 2026-12-31: the owner said games here means browser games, not games on Steam). They come from "Show HN" posts of the last 60 days whose title names a game. Stores, code hosts and titles of tools, terminal, console or phone games are left out, one row for each site. A game opens on its own page on games.flisk.si, so a page that is gone, or whose site refuses to be framed, is dropped. `items` are the trending ones (points and comments for their age); `more` are the newest of the rest. Nobody has played these, so a site shows them apart from a checked list.
- **Videos**: `items` are links to YouTube or Vimeo with at least 5 points on Hacker News in the last 14 days (most points for their age first); `more` are talks of the last 60 days by views. Their numbers cannot be compared, so they stay two lists.
- The YouTube API is not used. A YouTube address found on Hacker News is a link; its title is Hacker News's and we read no YouTube number.
- The job posts each list to `/api/view?name=games|videos`. The Worker cleans it (only `https` addresses, Ranker's block list and review words) and keeps it in the `views` table. No new table, no migration.
- A source that does not answer turns the run red and leaves the list that is there, for up to 8 days.
- No MCP server or SDK part yet: the two calls are public, key-free reads in the OpenAPI description, and `llms.txt` names them.

- **No card without a picture (a listed page that blocks screenshots gets a drawn cover with its name)** (2027-01-01: the owner called missing previews a very big bug). The job opens every row's picture. If it does not load, it takes a screenshot of the page with the runner's Chrome and Ranker serves it at `/preview/<key>.jpg`, kept in the `views` table for 30 days. A row that cannot be pictured is left out. The job does the same for the entries of Games (`game-<id>`) and Websites (`site-<id>`) that have no working picture, and those sites fall back to that address.

## Options

ICE: impact, confidence, ease, 1 to 10, multiplied. Estimates.

| How | I | C | E | ICE | Why, or why not |
| --- | --- | --- | --- | --- | --- |
| **Key-free sources, daily job in Ranker, shown on our own sites** | 7 | 8 | 8 | 448 | Chosen. Free, and nothing to sign up for |
| YouTube API too | 8 | 5 | 4 | 160 | Later, if wanted: shown in YouTube's own order, in its own band |
| Our own crawlers of video and game sites | 6 | 3 | 2 | 36 | Against most sites' terms, and breaks often |
| A separate product for each | 6 | 5 | 3 | 90 | Two more sites to build and be found |

## Consequences

- A site that shows the pictures makes its visitors load them from the game's own site, YouTube (`i.ytimg.com`) or media.ccc.de, and says so in its privacy page.
- The filter reads the title and the address. It does not play the game, so a find can still be something that does not run in a browser.
