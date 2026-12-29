# 0010. Ranker takes every repo, and the README stays short

Status: Accepted (2026-12-29). The owner asked that a repo that is added on GitHub is always on Ranker's website too, and left the design to us. Changes points 4 and 5 of [ADR 0009](0009-the-readme-is-a-list-that-people-add-to.md).

## Context

The README took every good repo. With many contributors it would become very long: GitHub shows only the first 500 KB of a README. A list of everything is also not a choice. Ranker has no such limit.

A repo from a pull request went to Ranker after the merge only. A small repo that is never merged would not get there at all.

## Decision

1. **Ranker is for every repo, and it comes first under "Add your repo".**
2. **The README has up to 25 repos for each topic.** A new one needs 100 stars and a commit in the last 6 months. In a full topic it takes the place of the repo with the fewest stars.
3. **The check of a pull request puts the new repo on Ranker at once**, also when it is too small for the README. Only a fork, an archived, a missing or a blocked repo is not sent.
4. **Once a day a job compares the whole list with Ranker**, adds what is missing, asks Ranker for each one by name, and goes red when one is not there.
5. **From outside, one pull request adds one repo**, so that nobody can fill Ranker's daily limit of submissions with one.

69% of the 2,829 repos that Ranker has with stars have 100 or more (2026-12-29), so the limit keeps out the very new ones and not the small ones. No topic has more than 11 repos now. The rules for stars and commits are asked only for new repos.

## Considered options

- **Once a week.** The owner's first idea. A day costs one more request to Ranker, and a missing repo is found sooner.
- **Send it after the merge only.** Safer against spam, but the Submit button already takes any repo without a person, so it would protect nothing.

## Consequences

- The job of a pull request from a fork has no secrets. It needs none: `/api/submit` is open.
- Stars can be bought. A person still looks at each repo before the merge.
- A repo that is taken out of the README stays on Ranker.
