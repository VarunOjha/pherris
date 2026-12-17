# Contributing

Thank you for helping. PHerris is small on purpose, so the rules are short.

## How a contribution flows

1. You open a pull request (fork the repository, branch, change, push).
2. CI runs the tests. The maintainer then asks an automated reviewer (Claude) to check the pull request against the rules below; it posts its findings as comments. It never merges and it can be wrong; reply to it if you disagree.
3. The maintainer reads the review and merges, or asks for changes.

## What is most useful

| You found | Change |
|---|---|
| A Composer package now has a Rust crate, or a mapped crate is wrong | `knowledge/packages.json` |
| Laravel Rust gained or lost a feature | `knowledge/framework.json` |
| A new published measurement | `knowledge/benefits.json` |
| A real port with recorded tokens and hours | `pilot/` and `knowledge/estimation.json` |
| A model price changed | `knowledge/models.json` |
| The scan miscounts or misses something | `engine/src/scan.js`, with a test |

## The rules

Every pull request is checked against these, by the reviewer and by the maintainer.

1. **One change per pull request.** A package correction and a scanner fix are two pull requests.
2. **Tests pass.** Run `scripts/test.sh` (Node.js 20 or later, nothing to install). A change to the engine comes with a test.
3. **Knowledge is sourced.** Every new or changed claim in `knowledge/` has a link in the pull request description that proves it (the crates.io page, the Laravel Rust documentation page, the benchmark). State the Laravel Rust version you checked. A crate marked as established must be maintained and widely used; a young or single-author crate is `"maturity": "early"`.
4. **Everything migrates.** Never write that something is "blocked", "cannot be migrated" or "stays on PHP". Missing in Rust means a native rewrite, with a cost.
5. **Figures come from the engine.** No hand-written hours, tokens or prices. Change a constant in `knowledge/estimation.json` only with a recorded pilot or a stated reason.
6. **The report stays short.** A change that adds a section or a line to the report removes one. Do not loosen the validator's length limits.
7. **No dependencies.** The engine uses Node.js built-ins only.
8. **Privacy holds.** The engine reads files and makes no network request except `lookup` (package names to crates.io). The HTML report has no scripts and no external requests.
9. **Examples are generated.** Do not edit files in `examples/` by hand.
10. **Unofficial.** No Laravel logo and no claim of affiliation.

## Not sure?

Open an issue first for anything larger than a correction: a new report section, a new kind of work, a change to how figures are computed.

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
