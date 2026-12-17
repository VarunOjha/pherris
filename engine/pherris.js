#!/usr/bin/env node
/**
 * The PHerris engine. The assess skill drives it; it is not meant to be used on its own.
 *   scan <app> --out <dir>         measure the application, write scan.json and a draft assessment.json
 *   report <assessment.json>       check the assessment, print the terminal report, write report.html
 *   lookup <vendor/package> ...    look for Rust crates that could replace Composer packages (crates.io)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { draftAssessment } from './src/draft.js';
import { renderHtml } from './src/html.js';
import { buildReport } from './src/report.js';
import { NotLaravelError, scanApp } from './src/scan.js';
import { renderTerminal } from './src/terminal.js';
import { validate } from './src/validate.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(fs.readFileSync(path.join(here, '..', 'knowledge', `${name}.json`), 'utf8'));
const knowledge = () => ({ framework: load('framework'), packages: load('packages'), estimation: load('estimation'), models: load('models'), benefits: load('benefits') });

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      out[key] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    } else out._.push(argv[i]);
  }
  return out;
}

function fail(message, code = 1) {
  process.stderr.write(`pherris: ${message}\n`);
  process.exit(code);
}

async function lookup(names) {
  for (const name of names) {
    if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(name)) fail(`"${name}" is not a Composer package name`);
    const [vendor, pkg] = name.toLowerCase().split('/');
    const queries = [...new Set([`${vendor} ${pkg}`.replace(/-/g, ' '), pkg.replace(/-/g, ' ')])];
    const hits = new Map();
    for (const query of queries) {
      try {
        const res = await fetch(`https://crates.io/api/v1/crates?per_page=6&q=${encodeURIComponent(query)}`, { headers: { 'user-agent': 'pherris (migration assessment plugin)' }, signal: AbortSignal.timeout(10_000) });
        if (res.ok) for (const c of (await res.json()).crates ?? []) hits.set(c.name, c);
      } catch {
        process.stdout.write(`  (could not reach crates.io for "${query}")\n`);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const lines = [...hits.values()].slice(0, 8).map((c) => `  ${c.name} ${c.max_version}  ${c.downloads} downloads, updated ${String(c.updated_at).slice(0, 10)}  ${c.repository ?? ''}\n    ${String(c.description ?? '').trim().slice(0, 140)}`);
    process.stdout.write(`${name}\n${lines.length ? lines.join('\n') : '  nothing on crates.io; search the web before calling it a rewrite'}\n`);
  }
  process.stdout.write('\nThese are search results, not verdicts. Open the repository: who maintains it, how old is it, does it cover what the application uses? A crate with few downloads and a few weeks of history is early-stage.\n');
}

const [command, ...rest] = process.argv.slice(2);
const opts = args(rest);

if (command === 'scan') {
  const app = opts._[0] ?? '.';
  const outDir = path.resolve(typeof opts.out === 'string' ? opts.out : path.join(app, 'pherris'));
  const k = knowledge();
  let scan;
  try {
    scan = scanApp(app, k);
  } catch (error) {
    if (error instanceof NotLaravelError) fail(error.message, 2);
    throw error;
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'scan.json'), `${JSON.stringify(scan, null, 2)}\n`);
  const draftFile = path.join(outDir, 'assessment.json');
  if (fs.existsSync(draftFile) && !opts.force) {
    process.stdout.write(`Kept the existing ${draftFile} (pass --force to start it again).\n`);
  } else {
    fs.writeFileSync(draftFile, `${JSON.stringify(draftAssessment(scan, k), null, 2)}\n`);
  }
  const t = scan.totals;
  const count = (status) => scan.packages.filter((p) => !p.dev && p.status === status).length;
  process.stdout.write(
    `${scan.app.name} (Laravel ${scan.app.laravel}): ${t.php_lines.toLocaleString('en-US')} lines in ${t.php_files.toLocaleString('en-US')} files, ${t.routes} routes.\n` +
      `Packages: ${count('builtin')} built into Laravel Rust, ${count('crate')} with a Rust crate (${scan.packages.filter((p) => !p.dev && p.maturity === 'early').length} of them early-stage), ${count('rewrite')} to rewrite, ${count('unknown')} not in the map.\n` +
      `Framework features to rebuild: ${scan.features.map((f) => `${f.title} (${f.uses})`).join(', ') || 'none found'}.\n` +
      `${t.vendor_installed ? '' : 'vendor/ is not installed, so package sizes are assumed.\n'}` +
      `${t.unscanned_php_lines >= 500 ? `NOT COUNTED: ${t.unscanned_php_lines.toLocaleString('en-US')} lines of PHP in ${t.unscanned_php_files.toLocaleString('en-US')} files outside the Laravel folders and composer autoload roots (${Object.entries(t.unscanned_folders).map(([dir, lines]) => `${dir}/ ${lines.toLocaleString('en-US')}`).join(', ')}). Decide whether they are part of the application.\n` : ''}` +
      `Knowledge base checked against Laravel Rust ${scan.knowledge.laravel_rust} on ${scan.knowledge.checked_on}.\n` +
      `Wrote ${path.join(outDir, 'scan.json')} and ${draftFile}\n`,
  );
} else if (command === 'report') {
  const file = opts._[0];
  if (!file || !fs.existsSync(file)) fail('report needs the path of an assessment.json');
  let assessment;
  try {
    assessment = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`${file} is not valid JSON: ${error.message}`);
  }
  const k = knowledge();
  const problems = validate(assessment, k);
  if (problems.length) {
    process.stderr.write(`The assessment is not ready (${problems.length} to fix):\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
    process.exit(1);
  }
  const report = buildReport(assessment, k);
  const htmlPath = path.resolve(typeof opts.html === 'string' ? opts.html : path.join(path.dirname(file), 'report.html'));
  fs.writeFileSync(htmlPath, renderHtml(report));
  const text = renderTerminal(report, { color: Boolean(opts.color), htmlPath });
  fs.writeFileSync(path.join(path.dirname(htmlPath), 'report.txt'), renderTerminal(report, { htmlPath }));
  process.stdout.write(text);
  if (report.verdict.hint !== assessment.verdict.feasibility) {
    process.stderr.write(`\nnote: the share of work with no mature Rust equivalent (${Math.round(report.estimate.unproven_share * 100)}%) would suggest "${report.verdict.hint}"; the verdict says "${assessment.verdict.feasibility}". Share is one input only; what the gaps are decides (see the skill, step 8).\n`);
  }
} else if (command === 'lookup') {
  if (opts._.length === 0) fail('lookup needs one or more Composer package names');
  await lookup(opts._);
} else {
  fail('commands: scan <app> [--out dir] [--force] | report <assessment.json> [--html file] [--color] | lookup <vendor/package>...', 64);
}
