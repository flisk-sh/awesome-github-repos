# 0009. The README is a list that people add to

Status: Accepted (2026-12-29). The owner chose the name `awesome-github-repos`. The product is still called Ranker, at ranker.flisk.si.

## Context

People could add a repo only on the website. In six weeks nobody from outside opened a pull request here, while awesome-mcp-servers, which has a list and a link to add to it, got 16 in four days.

A name does not do it alone. In the 30 days before this, general "awesome GitHub" lists got 0 to 7 pull requests, one of them with 17,536 stars. Lists about a topic got 61 to 491. So the list needs topics that a maker recognises, and a short way in.

## Decision

1. **The repository is called `awesome-github-repos`**, and its README is a list of repos under eight topics. They are the groups of `src/kinds.js`, with "Tools for programmers" and the others written the same way.
2. **A person adds one line to README.md.** The line has the live badge of the repo, so the numbers stay fresh without a commit.
3. **`scripts/list.mjs` checks each pull request** and gives the right line when one is wrong. It asks GitHub if a new repo is public, original, active and licensed. A person approves it.
4. **After the merge, a job sends the new repos to `/api/submit`**, the same call as the Submit button. So there is one ranking with two ways in.
5. **The order is A to Z.** It gives fewer conflicts than adding at the end, and no first place to ask for.
6. The old README is now [HOW_IT_WORKS.md](../HOW_IT_WORKS.md).

The first 70 repos were chosen by hand from the ones that Ranker's catalog calls `recommended`.

## Considered options

- **One JSON file for each repo, and a README made from them**, as in awesome-mcp-servers. A job has to commit the README to main, and here main needs a check that such a commit cannot have. It would need a way around that rule.
- **List everything Ranker follows.** More than 3,000 repos is a database, not a list. The website has it.
- **A separate repo for the list.** Nothing to rename, but the two would send people to each other.

## Consequences

- Two pull requests that add a line at the same place conflict, and the second has to be updated.
- A program can add a repo with `POST /api/submit`, as before.
- A repo that is merged here stays on Ranker when its line is removed.
- The rank of a repo that is new to Ranker shows after the job has run, so its badge is empty in the pull request.
- GitHub sends `flisk-sh/ranker` to the new name, as long as nobody makes a new repository with the old one.
