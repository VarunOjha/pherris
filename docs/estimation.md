# How the figures are computed

Every hour, token and dollar in a PHerris report is computed by `engine/src/estimate.js` from the work items in the assessment and the constants in `knowledge/estimation.json`. It is a heuristic ballpark with a stated contingency, not a quote.

## Work items

The assessing agent ends up with a list of work items. Each has:

| Field | Meaning | Who sets it |
|---|---|---|
| `php_lines` | Size: lines of PHP to port, or for a rewrite the lines of the capability being replaced | Measured for application code; judged for rewrites |
| `kind` | Direct port, port with redesign, native rewrite, package rewrite, early-stage Rust crate, mature Rust crate | Knowledge base, corrected by the agent |
| `difficulty` | Low, moderate, high, very high | Judged by the agent from the code |

## Formula

```
units           = php_lines x kind weight x difficulty weight
tokens          = units x pilot tokens per line x scale x (1 + contingency)
agent hours     = units x pilot seconds per line x scale x (1 + contingency)
engineer hours  = (php_lines x 0.66 x kind review weight x difficulty weight / 190
                   + setup hours of the kind, at most 2 + lines / 50) x (1 + contingency)
cutover         = 15% of engineer hours and 5% of tokens on top (side-by-side run, data checks, switch)
phases          = 12 engineer hours each x (1 + contingency)
agent cost      = tokens by type x the model's list price
duration        = engineer hours / (engineers x 30 focused hours a week)
```

| Constant | Value | Basis |
|---|---|---|
| Tokens per PHP line | 24 output, 4,980 cache read, 92 cache write | **Measured**: pilot port of a 2,609-line API on Claude Opus 5.5 ([pilot/](../pilot/)) |
| Agent seconds per PHP line | 0.3 | **Measured**: same pilot |
| Rust lines per PHP line | 0.66 | **Measured**: same pilot |
| Kind weight (tokens / review / setup hours) | direct port 1 / 1 / 2; redesign 1.5 / 1.3 / 4; native or package rewrite 2.2 / 1.6 / 12; early-stage crate 1.3 / 1.5 / 8; mature crate 1 / 1 / 2 | Assumption |
| Difficulty weight | low 0.6, moderate 1, high 1.6, very high 2.5 | Assumption |
| Scale | (total units / 2,609)^0.15, at most 3 | Assumption: big codebases cost more per line |
| Review speed | 190 Rust lines an hour | Assumption |
| Contingency | 15% | Policy (user, 2026-12-17; was 50%). Applied to every hour and token. Stated here only, not in the report |

## Rewrites

- A **framework feature** Laravel Rust lacks is sized as a one-off component plus a few lines for every place it is used (`knowledge/framework.json`).
- An **early-stage Rust crate** (a young port with little use behind it) is sized as half a rewrite: adopting it saves writing, not verifying.
- A **package rewrite** is sized as the part of the package the application uses, never automatically the whole package. The draft starts from the number of importing files and the package's size in `vendor/`; the agent corrects it after reading how the package is used.

## What is weak

One pilot, on one small API, on one model. The same token count is assumed for every model. The report's model table therefore adds an "Engineer time" label (lower, as estimated, higher, much higher) from each model's capability `tier` in `knowledge/models.json` relative to the assessed model; the tiers are judgement, and the effect on hours is not quantified. Review speed and all weights are judgement. Expect the constants to move as more pilots are recorded; a second pilot on a mid-size application is the most valuable thing to add.
