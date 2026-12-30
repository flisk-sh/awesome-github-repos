# 0012. Resting on a product shows three alternatives

Status: Accepted (2026-12-29). The owner asked to see competitors in lists, without opening a product.

## Decision

1. **Resting the pointer or the keyboard on a product shows up to three alternatives**: rows of the ranking and of search, the tiles on a product page, and mentions of a product.
2. **They are asked for only then**, from `GET /api/rivals?p=<slug>`, the same answer a program gets (`public/openapi.json`). The pages do not get heavier.
3. **They are the ones the product page shows** (`src/rivals.js`), under the same word, "alternatives".
4. A touch screen has no hover. The product page lists them there.

## Considered options

- **Put them in every row of the page.** Three more links in each of 50 rows, sent to everyone for the few who look.

## Consequences

- A product that is not alike enough to any other shows nothing.
