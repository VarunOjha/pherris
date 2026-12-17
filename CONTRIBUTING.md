# Contributing

The most valuable contributions are corrections to what PHerris knows.

| You found | Change |
|---|---|
| A Composer package now has a Rust crate, or a mapped crate is wrong | `knowledge/packages.json` (give the crates.io or repository link in the pull request) |
| Laravel Rust gained or lost a feature | `knowledge/framework.json` (name the release and the documentation page) |
| A new published measurement | `knowledge/benefits.json` (source, setup and caveat) |
| A real port with recorded tokens and hours | `pilot/` and `knowledge/estimation.json`; this is what makes the estimate better |
| A model price changed | `knowledge/models.json` |

Run `scripts/test.sh` before opening a pull request. Keep the report short: a change that adds a section should remove one.
