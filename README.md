<h1 align="center">PHerris</h1>

<p align="center">
<b>Should your Laravel PHP application move to Laravel Rust? What would it cost, and is it worth it yet?</b><br>
A plugin for Claude Code and Codex that reads your codebase and answers with a short, shareable planning report.
</p>

<p align="center">
<a href="https://github.com/VarunOjha/pherris/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/VarunOjha/pherris/actions/workflows/ci.yml/badge.svg"></a>
<a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-green.svg"></a>
<img alt="Works with Claude Code" src="https://img.shields.io/badge/Claude%20Code-plugin-d97757.svg">
<img alt="Works with Codex" src="https://img.shields.io/badge/Codex-plugin-000000.svg">
<img alt="Checked against Laravel Rust 0.4.0" src="https://img.shields.io/badge/Laravel%20Rust-0.4.0-b7410e.svg">
</p>

<p align="center">
<a href="examples/krayin-crm/report.pdf"><img alt="First screen of a PHerris report: verdict, engineer hours, agent cost and the case for Rust" src="examples/images/krayin-crm.png" width="820"></a>
</p>

Laravel Rust promises the Laravel you know with a fraction of the memory and compile-time safety. Whether *your*
application can get there is a different question: it depends on your packages, your Blade views, your soft
deletes, your sign-in. PHerris (PHP + Ferris) answers it for one application, in about five minutes of agent time:

| You ask | The report says |
|---|---|
| Can we migrate? | **Feasible**, **feasible with native rewrites**, or **not advisable yet**, plus a difficulty label and the decision in one sentence |
| What does it cost? | Engineer hours and weeks, tokens, and agent cost on the model you would use |
| What makes it expensive? | Every package and framework feature with no mature Rust equivalent, each costed as a native rewrite |
| How would we do it? | A phased plan with hours, cost and an exit check per phase |
| Why bother? | The published evidence for Rust (memory, safety, throughput) and what this application in particular gains |
| When should we look again? | The framework release or crate that would change the answer |

PHerris produces a **planning document**. It does not port code.

> **Unofficial.** Not affiliated with or endorsed by Laravel, Anthropic or OpenAI. "Laravel" is a trademark of Laravel Holdings Inc.

## Quick start

Install the plugin, open your Laravel PHP application, and ask.

**Claude Code**

```text
/plugin marketplace add VarunOjha/pherris
/plugin install pherris@pherris
```

Then run `/pherris:assess`, or just say *"assess migrating this app to Laravel Rust"*.

**Codex**

```sh
codex plugin marketplace add VarunOjha/pherris
```

Install PHerris from the plugin directory and ask the same question.

**Requirements:** Node.js 20 or later. Nothing else to install; the plugin has no dependencies.

You get the report in the terminal and as `pherris/report.html` in your repository, a page that prints to PDF
from any browser. If the repository is not a Laravel PHP application, PHerris says so and stops.

## Example reports

Three open-source applications, assessed on 2026-12-17 against Laravel Rust 0.4.0, costed on Claude Opus 5.5
with two engineers:

| Application | Verdict | Difficulty | Engineer time | Agent cost | Report |
|---|---|---|---|---|---|
| [Krayin CRM](https://github.com/krayin/laravel-crm) (113,000 lines) | 🟢 Feasible | High | 695 h, about 12 weeks | $597 | [PDF](examples/krayin-crm/report.pdf) · [terminal](examples/krayin-crm/report.txt) |
| [BookStack](https://github.com/BookStackApp/BookStack) (99,000 lines) | 🟡 Feasible, with native rewrites | High | 725 h, about 12 weeks | $539 | [PDF](examples/bookstack/report.pdf) · [terminal](examples/bookstack/report.txt) |
| [Monica](https://github.com/monicahq/monica) (490,000 lines) | 🔴 Not advisable yet | Very high | 2,470 h, about 41 weeks | $2,940 | [PDF](examples/monica/report.pdf) · [terminal](examples/monica/report.txt) |

What separates them is not size. Krayin signs users in with the framework's own session guard, so nothing
critical rests on a rewrite. Monica's API sign-in and billing would rest on Rust ports that were two weeks old
when it was assessed.

These are independent assessments of public code, written by an AI agent. They are not statements by, or about
the quality of, those projects.

<details>
<summary><b>What the terminal report looks like</b></summary>

```text
╭────────────────────────────────────────────────────────────────────────────╮
│ PHerris · migration assessment                                  2026-12-17 │
│ krayin/laravel-crm  →  Laravel Rust 0.4.0                                  │
╰────────────────────────────────────────────────────────────────────────────╯

  Feasibility   Feasible
  Difficulty    High

  The migration is feasible on Laravel Rust 0.4.0; no sign-in or
  access-control path depends on a rewrite.

  ESTIMATE
  ──────────────────────────────────────────────────────────────────────────
  Engineer time         695 h   about 12 weeks, assuming 2 engineers
  Agent cost             $597   1.4B tokens on Claude Opus 5.5
  No Rust equivalent      11%   of total effort

  EFFORT BY TYPE OF WORK
  ──────────────────────────────────────────────────────────────────────────
  Direct port            ████████░░░░░░░░░  48%     260 h      $277
  Port with redesign     ██████░░░░░░░░░░░  38%     205 h      $258
  Native rewrite         █░░░░░░░░░░░░░░░░   5%      28 h       $23
  Package rewrite        █░░░░░░░░░░░░░░░░   4%      21 h under $10
  Early-stage Rust crate ░░░░░░░░░░░░░░░░░   2%      11 h under $10
  Established Rust crate █░░░░░░░░░░░░░░░░   3%      17 h under $10

  PHASED PLAN
  ──────────────────────────────────────────────────────────────────────────
  1  Foundation                                 81 h    165M       $72
  2  Native rewrites                            96 h     81M       $35
  3  Business logic                            140 h    305M      $132
  4  HTTP and interface                        285 h    761M      $330
  5  Verification and cutover                   96 h     66M       $28
```

The full version adds the rationale, the principal risks and when to reassess: [examples/krayin-crm/report.txt](examples/krayin-crm/report.txt).
</details>

## Why consider Laravel Rust at all

The report opens with the case for moving, using published measurements and naming their source:

| | Laravel Rust | Laravel PHP | Source |
|---|---|---|---|
| Memory at a steady 50 requests/s | 16 MB | 134 MB (Octane) | [Laravel benchmark](https://laravel.com/blog/laravel-rust-benchmark) |
| Peak error-free throughput, same instance | 1,774 requests/s | 97 requests/s | [Laravel benchmark](https://laravel.com/blog/laravel-rust-benchmark) |
| Column names, relationships, validated input, authorization | Checked at compile time | Checked at run time | [Laravel announcement](https://laravel.com/blog/introducing-laravel-for-rust) |

These are measurements of small reference applications, not forecasts for yours. The report says so, and adds
what your application specifically stands to gain and what it will keep paying (a pre-1.0 framework, Rust
review skills, slower builds).

## How it works

```mermaid
flowchart LR
    A[Your Laravel PHP app] --> S[Measure<br/>lines by part, packages,<br/>framework features in use]
    S --> J[Agent reads the code<br/>and the current Laravel Rust release]
    K[Knowledge base<br/>framework gaps, 300+ packages,<br/>live crates.io lookups] --> J
    J --> W[Work items<br/>each with a kind and a difficulty]
    W --> E[Estimate<br/>hours, tokens, cost]
    E --> R[Report<br/>terminal + print-ready HTML]
```

1. **Measure.** The plugin counts what is in the application: lines per part (data model, business logic, HTTP, views, tests), Composer packages and where they are imported, and the Laravel features in use that Laravel Rust lacks.
2. **Judge.** The agent reads your code and checks the current Laravel Rust release. For every package without a known Rust counterpart it searches crates.io and GitHub before calling it a rewrite, then sizes the work by what your application really uses.
3. **Estimate.** Hours, tokens and cost are computed from the work items, scaled from a recorded pilot port. The method and every constant are in [docs/estimation.md](docs/estimation.md).

Every piece of work is exactly one of six kinds, and difficulty is a separate label:

| Kind | Meaning |
|---|---|
| Direct port | Laravel Rust has the same concept; the code is translated |
| Port with redesign | Laravel Rust does it differently (Blade views, for example) |
| Native rewrite | The framework has no equivalent (soft deletes, translations) |
| Package rewrite | A Composer package with no Rust counterpart |
| Early-stage Rust crate | A Rust port exists but is young; it is adopted and verified |
| Established Rust crate | A mature crate replaces the package; integration only |

Nothing is ever reported as "cannot be migrated". Where Rust has no equivalent, the report says what writing one
costs, and the verdict says whether that is worth paying now or after the framework has matured.

## Run it again as Laravel Rust matures

Laravel Rust has been in public beta since 2026-12-01 and releases often; gaps close between releases. Each
assessment checks the current release before judging, and each report ends with a "Reassess when" line. Run
PHerris again after a release and the answer moves with it.

## Privacy

- The engine only reads files in your repository. It never runs your application.
- The one network call it makes sends Composer **package names** to crates.io to look for Rust equivalents. No code leaves your machine through PHerris; your coding agent reads the code under its own terms, as it does for any task.
- The HTML report is one self-contained file with no scripts and no external requests.

## Honest limits

- **The estimate is a ballpark.** Token rates come from one recorded pilot port of a small API ([pilot/](pilot/)); the weights for redesigns, rewrites and review speed are stated assumptions.
- **The agent's judgement matters.** Sizes are measured, but the kind of work, the difficulty and the verdict are judged by the agent from your code. Two runs can differ.
- **Cheaper models are not free savings.** The report prices the same work on other models and labels the effect on engineer time; that effect is indicative, not measured.
- **It is a snapshot.** Laravel Rust is pre-1.0. An assessment describes one release on one day.
- **Benefit figures are other people's measurements** of small applications.

## Project layout

| Path | What it is |
|---|---|
| `skills/assess/SKILL.md` | The procedure the agent follows (`/pherris:assess`) |
| `engine/` | Dependency-free Node.js program the skill drives: measures, validates, estimates, renders |
| `knowledge/` | What PHerris knows: framework gaps, package map, benefits evidence, estimation constants, model prices |
| `examples/` | The three example reports above |
| `pilot/` | The recorded port the token rates come from |
| `docs/estimation.md` | How every figure is computed |

## Contributing

The most useful contribution is a correction to what PHerris knows: a package that now has a Rust crate, a
feature Laravel Rust gained, or a real port with recorded tokens and hours. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
