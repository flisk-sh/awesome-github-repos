# 0002. The hourly job works out stars by kind

Status: Accepted (2026-12-26). Builds on [0001](0001-a-product-has-a-kind-from-a-fixed-list.md).

## Context

[Flisk Trends](https://trends.flisk.si) wants to show what rises: which kinds of products gain stars, day by day, and which products grow fastest. Ranker has a snapshot of every product and day, but adding up 90 days of 2,495 products takes far more than the 10 ms of CPU that a request has on the free plan.

## Decision

`src/trends.js` adds it up in the hourly GitHub job, next to the other views, and `GET /api/v1/trends` hands out the finished text: the days, for each kind the stars gained on each day, and up to 60 products with the largest gain in a day, a week and a month, with their stars of 30 days. It is public like the pages it comes from. It has only what GitHub shows to everybody, and nothing about visitors.

- A day without a snapshot counts as no change, and the next one gets the whole difference.
- Stars that go down count as 0, so one repository that loses its fake stars does not hide a whole kind.
- A product counts from the day after its first snapshot, so listing it is not a jump.

## Considered options

- **Trends asks for each product.** Rejected: 100 requests each time, on a shared limit of 100,000 a day.
- **Trends keeps its own history.** Rejected: it would start today, and Ranker already has 90 days.

## Consequences

- The numbers are as old as the last hourly job, and the address answers 503 for a copy older than the limit that the other views have.
- A better rule in `src/kinds.js` changes the past too, because everything is added up again each time.
