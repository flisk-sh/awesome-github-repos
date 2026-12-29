# Add your repo

Any open repo can be on [Flisk Ranker](https://ranker.flisk.si), with its rank and badge: **[paste your link](https://ranker.flisk.si/submit)**, and it is there at once.

[README.md](README.md) is a short list of up to 25 repos for each topic. If your repo has 100 stars or more, add one line there. You can do it in your browser, and there is nothing to install.

1. **[Open README.md to edit it](https://github.com/flisk-sh/awesome-github-repos/edit/main/README.md)**. GitHub asks to make your own copy of the repository: say yes.
2. Find your topic and add your line, in A to Z order:

   ```md
   | [owner/name](https://github.com/owner/name) | What a person can do with it, in one sentence. | [![Rank](https://ranker.flisk.si/badge/owner-name.svg?period=weekly&size=small)](https://ranker.flisk.si/p/owner-name) |
   ```

3. Press **Commit changes**, then **Create pull request**.

A check reads your line. If something is wrong, it says what, and gives you the whole line to copy. The check also puts your repo on Ranker, so it has a rank even if it is still too small for this page. Then a person looks at it.

## What we accept

1. **People can use it.** It does something for a person who did not make it, and its README says what and how to start.
2. **It is open source.** GitHub finds a license in it.
3. **Somebody looks after it.** It has a commit in the last 6 months, and it is not archived or a fork.
4. **Other people like it.** It has 100 stars or more.
5. **The description is true.** Plain words, up to 130 characters, and no advertising.
6. **The pull request is one repo.** One new line, and nothing else. Say if you are the maker: that is welcome.

We say no to these:

- **N1.** Harm to other people: malware, spam, stolen accounts, or breaking into systems that are not yours. Tools to test your own systems are fine.
- **N2.** Adult content and gambling.
- **N3.** Cracks, keys and other ways around paying.
- **N4.** Bought stars, or a copy that uses the name of another project.

New and not in English are not reasons to say no. A repo with 3 stars is welcome on Ranker.

**When a topic has 25 repos**, a new one takes the place of the repo with the fewest stars there. The check says which line to take out. That repo stays on Ranker.

## How we decide

| What we see | What we do |
| --- | --- |
| 1 to 6 are true, and no N | Merge |
| Something is missing | One comment that says what to change. After 14 days without an answer we close it, and you can open it again |
| An N is true | Close, with its number and one sentence that says why |

The order in a topic is A to Z, and nobody can buy a place or a rank. Why it works like this: [ADR 0009](docs/adr/0009-the-readme-is-a-list-that-people-add-to.md).

## Change the code

This repo also holds the code of [ranker.flisk.si](https://ranker.flisk.si). [How it works](docs/HOW_IT_WORKS.md) explains it.

```sh
bun scripts/list.mjs --check   # is every line right?
bun test
```
