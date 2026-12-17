# Changelog

## 0.2.0 (2026-12-17)

First public release. Rebuilt from scratch around one purpose: a cost-benefit assessment of migrating a Laravel PHP application to Laravel Rust.

- One skill, `/pherris:assess`, for Claude Code and Codex. It refuses repositories that are not Laravel PHP applications.
- A short report: terminal text and a print-ready HTML page (verdict, cost, rationale, effort by type of work, native rewrites, dependencies, phased plan, risks).
- Six kinds of work (direct port, port with redesign, native rewrite, package rewrite, early-stage Rust crate, established Rust crate) with a separate difficulty label. Nothing is "blocked".
- Verdict decided by what the gaps are: a critical path (sign-in, access control, payments) on a rewrite or a young crate means "not advisable yet".
- Agent cost on one chosen model, with the same work priced on other models and labelled for its effect on engineer time.
- Scanner handles modular applications (`packages/Vendor/Module/src`), reports PHP it did not count, and sets aside packages no file imports.
- Knowledge base checked against Laravel Rust 0.4.0: framework gaps, 300+ Composer packages, published benefit measurements.
- Three example reports: Krayin CRM, BookStack, Monica.
- Dependency-free engine. The behaviour matrix, benchmark harness, website and scoring of 0.1 are gone.
