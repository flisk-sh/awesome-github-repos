# 0003. One partner card in the marked box beside the list

Status: Accepted (2026-12-26). The owner asked for cards from [ads.flisk.si](https://github.com/flisk-sh/ads) here.

## Context

[ads.flisk.si](https://ads.flisk.si) is a free exchange: a partner shows our card, and theirs shows on Flisk sites. No money, no tracking. Ranker promises that nobody can buy a rank, and its home page already has a marked box for a sponsor, "kept apart from the list", which was empty.

## Decision

- The card goes in **that box**, on the home page, in all languages. Never between products, on a product's page or in a badge.
- It says "Partner" (or "From Flisk" for ours) and "Nobody paid for it, and it never changes a rank". The whole box is the link, with `rel="sponsored noopener"`; Report is its own link.
- **The same for everybody.** The Worker asks for all visitors together and keeps the answer for an hour, or ten minutes when it was no good. The finished page is kept for five minutes, so the card changes often and says nothing about a visitor.
- **It can never break the page.** One second at most, and every failure means the empty box as before. `ADS_URL` empty turns it off.

## Considered options

- **A row in the list.** Rejected: it would look like a rank.
- **Paid cards.** Not now. The exchange has no money, and payment needs its own decision.

## Consequences

- No new request for a visitor except the picture, and one an hour from each Cloudflare location to the exchange.
- With more than one partner the page of a signed-in person can differ from one load to the next, so its `etag` matches less often.

Update (2026-12-28): a paid card says "Sponsored" and does not say "Nobody paid for it" ([partners ADR 0023](https://github.com/flisk-sh/partners/blob/main/docs/adr/0023-ads-you-paid-for-and-pay-to-be-shown.md)).
