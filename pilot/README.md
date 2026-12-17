# Pilot ports

Real migrations done by a coding agent while its tokens and time were recorded. They calibrate the
estimate ([docs/estimation.md](../docs/estimation.md)); the per-line rates derived from a pilot go into
the constants in `knowledge/estimation.json`.

| Pilot | Application | Model | Result |
|---|---|---|---|
| `laravel-jwt-api/` | [SohanChy/Simple-Laravel-REST-API-Boilerplate-With-Multi-Role-and-JWT](https://github.com/SohanChy/Simple-Laravel-REST-API-Boilerplate-With-Multi-Role-and-JWT) (MIT, Laravel 5.4, 10 routes) | Claude Opus 5.5 in Claude Code, headless | 13 minutes, 13.5M tokens, $5.83; release build and 42 tests pass |

Each directory holds the prompt the agent was given (`PROMPT.md`), the launcher (`run.sh`), the Docker wrapper
for cargo (`cargo.sh`), the recorded usage (`usage.json`) and the agent's own notes on what it ported and where
the Rust behaviour differs (`PORT-NOTES.md`). The PHP source and the ported Rust code are not stored here.

To add a pilot: copy a directory, point `php/` at another application, run it, then divide its recorded tokens and
seconds by the application's PHP line count and update `pilot` in `knowledge/estimation.json`. A pilot only counts if
its build and tests pass when you run them yourself.
