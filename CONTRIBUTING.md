# Add your repo

One line in [README.md](README.md). You can do it in your browser, and there is nothing to install. In a hurry? [Paste your link on the website](https://ranker.flisk.si/submit): your repo gets its rank at once, without a place on this list.

1. **[Open README.md to edit it](https://github.com/flisk-sh/awesome-github-repos/edit/main/README.md)**. GitHub asks to make your own copy of the repository: say yes.
2. Find your topic and add your line, in A to Z order:

   ```md
   | [owner/name](https://github.com/owner/name) | What a person can do with it, in one sentence. | [![Rank](https://ranker.flisk.si/badge/owner-name.svg?period=weekly&size=small)](https://ranker.flisk.si/p/owner-name) |
   ```

3. Press **Commit changes**, then **Create pull request**.

A check reads your line. If something is wrong, it says what, and gives you the whole line to copy. A person looks at each new repo. After the merge, Ranker starts to follow your repo and the badge shows its rank. Until then the badge can be empty.

## What we accept

1. **People can use it.** It does something for a person who did not make it, and its README says what and how to start.
2. **It is open source.** GitHub finds a license in it.
3. **Somebody looks after it.** It is not archived, and it is not a fork.
4. **The description is true.** Plain words, up to 130 characters, and no advertising.
5. **The pull request is one repo.** One new line, and nothing else. Say if you are the maker: that is welcome.

We say no to these:

- **N1.** Harm to other people: malware, spam, stolen accounts, or breaking into systems that are not yours. Tools to test your own systems are fine.
- **N2.** Adult content and gambling.
- **N3.** Cracks, keys and other ways around paying.
- **N4.** Bought stars, or a copy that uses the name of another project.

New, small and not in English are not reasons to say no. A repo with 3 stars is welcome.

## How we decide

| What we see | What we do |
| --- | --- |
| 1 to 5 are true, and no N | Merge |
| Something is missing | One comment that says what to change. After 14 days without an answer we close it, and you can open it again |
| An N is true | Close, with its number and one sentence that says why |

The order in a topic is A to Z, and nobody can buy a place or a rank. Why it works like this: [ADR 0009](docs/adr/0009-the-readme-is-a-list-that-people-add-to.md).

## Change the code

This repo also holds the code of [ranker.flisk.si](https://ranker.flisk.si). [How it works](docs/HOW_IT_WORKS.md) explains it.

```sh
bun scripts/list.mjs --check   # is every line right?
bun test
```
