import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { draftAssessment } from '../src/draft.js';
import { estimate, feasibilityHint } from '../src/estimate.js';
import { renderHtml } from '../src/html.js';
import { buildReport } from '../src/report.js';
import { NotLaravelError, scanApp } from '../src/scan.js';
import { renderTerminal } from '../src/terminal.js';
import { validate } from '../src/validate.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'knowledge', `${name}.json`), 'utf8'));
const knowledge = { framework: load('framework'), packages: load('packages'), estimation: load('estimation'), models: load('models'), benefits: load('benefits') };
const app = path.join(here, 'fixtures', 'app');
const engine = path.join(here, '..', 'pherris.js');

function finished() {
  const a = draftAssessment(scanApp(app, knowledge), knowledge);
  a.app.summary = 'A small shop.';
  a.verdict = { feasibility: 'feasible-with-rewrites', difficulty: 'moderate', headline: 'Worth doing after 1.0.', summary: 'Small app, two rewrites.', revisit: 'When soft deletes land.' };
  a.benefits = [{ title: 'Memory', text: 'Fewer workers.' }, { title: 'Safety', text: 'Typed orders.' }];
  a.risks = [{ title: 'Beta', text: 'APIs may change.' }, { title: 'Tests', text: 'Few tests.' }];
  for (const item of a.work) {
    if (item.package) item.rust ??= 'some-crate';
    if (/TODO/.test(item.note)) item.note = 'Rewritten as a small module.';
  }
  return a;
}

test('refuses anything that is not a Laravel PHP application', () => {
  assert.throws(() => scanApp(path.join(here, 'fixtures', 'notlaravel'), knowledge), NotLaravelError);
  assert.throws(() => scanApp(os.tmpdir(), knowledge), NotLaravelError);
  const run = spawnSync('node', [engine, 'scan', path.join(here, 'fixtures', 'notlaravel')], { encoding: 'utf8' });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /not a Laravel PHP application/);
});

test('scan measures components, features and packages', () => {
  const scan = scanApp(app, knowledge);
  const component = (id) => scan.components.find((c) => c.id === id);
  assert.equal(component('data').files, 1);
  assert.equal(component('http').files, 2);
  assert.equal(component('views').files, 1);
  assert.equal(scan.totals.routes, 2);
  const feature = (id) => scan.features.find((f) => f.id === id);
  const pkg = (name) => scan.packages.find((p) => p.name === name);
  assert.equal(feature('soft-deletes').uses, 2);
  assert.equal(feature('localization').uses, 3);
  assert.equal(pkg('laravel/sanctum').maturity, 'early');
  assert.ok(feature('soft-deletes').examples[0].startsWith('app/'));
  assert.equal(pkg('laravel/sanctum').status, 'crate');
  assert.equal(pkg('laravel/sanctum').files_using, 1);
  assert.equal(pkg('laravel/sanctum').version, '4.0.1');
  assert.equal(pkg('spatie/laravel-permission').status, 'crate');
  assert.equal(pkg('acme/unknown-thing').status, 'unknown');
  assert.equal(pkg('phpunit/phpunit').dev, true);
});

test('draft has one item per component, feature and package, and is not reportable until finished', () => {
  const draft = draftAssessment(scanApp(app, knowledge), knowledge);
  const ids = draft.work.map((item) => item.id);
  for (const id of ['data', 'http', 'views', 'feature:soft-deletes', 'feature:localization', 'package:laravel/sanctum', 'package:spatie/laravel-permission', 'package:acme/unknown-thing']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('package:phpunit/phpunit'));
  assert.equal(draft.work.find((item) => item.id === 'package:laravel/sanctum').kind, 'package-early');
  assert.equal(draft.work.find((item) => item.id === 'package:acme/unknown-thing').kind, 'package-rewrite');
  assert.equal(draft.work.find((item) => item.id === 'package:spatie/laravel-permission').kind, 'package-early');
  assert.ok(validate(draft, knowledge).length > 5);
  assert.deepEqual(validate(finished(), knowledge), []);
});

test('validation enforces allowed values and brevity', () => {
  const a = finished();
  a.verdict.feasibility = 'blocked';
  a.verdict.summary = 'x'.repeat(400);
  a.work[0].phase = 99;
  a.work[1].note = 'short';
  a.model = 'nope';
  const problems = validate(a, knowledge).join('\n');
  for (const expected of ['verdict.feasibility', 'the limit is', 'no phase with id 99', 'model:', 'say in a sentence']) assert.match(problems, new RegExp(expected));
});

test('estimate: rewrites cost more than ports, contingency is applied, models differ only in price', () => {
  const a = finished();
  const base = { id: 'x', title: 'x', difficulty: 'moderate', php_lines: 1000, phase: 1, note: 'n' };
  a.work = [{ ...base, id: 'p', kind: 'port' }, { ...base, id: 'r', kind: 'rewrite' }];
  const est = estimate(a, knowledge);
  const [port, rewrite] = est.items;
  assert.ok(rewrite.tokens > port.tokens * 2);
  assert.ok(rewrite.engineer_hours > port.engineer_hours);
  const k = knowledge.estimation;
  assert.ok(Math.abs(port.engineer_hours - ((1000 * k.engineer.rust_lines_per_php_line) / k.engineer.review_rust_lines_per_hour + k.kinds.port.setup_hours) * (1 + k.contingency)) < 1e-9);
  assert.ok(Math.abs(est.total.engineer_hours - ((port.engineer_hours + rewrite.engineer_hours) * (1 + k.cutover.engineer_share) + a.phases.length * k.engineer.hours_per_phase * (1 + k.contingency))) < 1e-9);
  assert.ok(est.unproven_share > 0.5 && est.unproven_share < 1);
  const cost = (id) => est.by_model.find((m) => m.id === id).cost;
  assert.ok(cost('claude-fable-5-2') > cost('claude-opus-5-5') && cost('claude-opus-5-5') > cost('claude-haiku-5-5'));
  assert.ok(Math.abs(cost(est.model.id) - est.total.cost) < 1e-6);
  const time = (id) => est.by_model.find((m) => m.id === id).engineer_time;
  assert.equal(time(est.model.id), 'As estimated');
  assert.equal(time('claude-fable-5-2'), 'Lower');
  assert.equal(time('claude-sonnet-5-5'), 'Higher');
  assert.equal(time('claude-haiku-5-5'), 'Much higher');
  assert.equal(feasibilityHint(0.1, k), 'feasible');
  assert.equal(feasibilityHint(0.3, k), 'feasible-with-rewrites');
  assert.equal(feasibilityHint(0.7, k), 'not-yet');
});

test('the pilot reproduces: a plain port of the pilot app costs what the pilot cost, before contingency', () => {
  const a = finished();
  const pilot = knowledge.estimation.pilot;
  a.work = [{ id: 'all', title: 'all', kind: 'port', difficulty: 'moderate', php_lines: pilot.php_lines, phase: 1, note: 'n' }];
  a.model = 'claude-opus-5-5';
  const est = estimate(a, knowledge);
  assert.ok(Math.abs(est.total.cost / (1 + knowledge.estimation.contingency) / (1 + knowledge.estimation.cutover.token_share) - 5.83) < 0.1, String(est.total.cost));
});

test('reports: terminal fits 78 columns, HTML is self-contained and escapes repository text', () => {
  const a = finished();
  a.app.name = '<script>alert(1)</script>';
  a.work[0].note = 'Uses <b>magic</b> & "quotes".';
  const report = buildReport(a, knowledge);
  const text = renderTerminal(report);
  for (const line of text.split('\n')) assert.ok(line.length <= 78, `${line.length}: ${line}`);
  for (const word of ['Feasibility', 'Engineer time', 'Agent cost', 'Phased plan', 'Rationale']) assert.match(text, new RegExp(word, 'i'));
  const html = renderHtml(report);
  assert.ok(!html.includes('<script'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('Uses &lt;b&gt;magic&lt;/b&gt; &amp; &quot;quotes&quot;.'));
  assert.ok(!/(src|href)="https?:/.test(html));
  for (const banned of ['blocked', 'stays on PHP', 'no equivalent ·']) assert.ok(!html.toLowerCase().includes(banned.toLowerCase()), banned);
});

test('command line: scan writes a draft and keeps a finished one; report writes html and txt', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pherris-'));
  execFileSync('node', [engine, 'scan', app, '--out', dir]);
  const file = path.join(dir, 'assessment.json');
  assert.equal(spawnSync('node', [engine, 'report', file]).status, 1);
  fs.writeFileSync(file, JSON.stringify(finished()));
  assert.match(execFileSync('node', [engine, 'scan', app, '--out', dir], { encoding: 'utf8' }), /Kept the existing/);
  const out = execFileSync('node', [engine, 'report', file], { encoding: 'utf8' });
  assert.match(out, /acme\/shop/);
  assert.ok(fs.existsSync(path.join(dir, 'report.html')) && fs.existsSync(path.join(dir, 'report.txt')));
  fs.rmSync(dir, { recursive: true });
});

test('modular applications: folders classify at any depth, routes count, unscanned PHP is reported, unused packages are set aside', () => {
  const scan = scanApp(path.join(here, 'fixtures', 'modular'), knowledge);
  const part = (id, name) => scan.components.find((c) => c.id === id).parts[name]?.files ?? 0;
  assert.equal(scan.totals.translation_files, 1);
  assert.equal(scan.totals.routes, 2);
  assert.equal(part('data', 'migrations'), 1);
  assert.equal(part('tests', 'tests'), 1);
  assert.equal(part('http', 'controllers'), 1);
  assert.equal(part('logic', 'services'), 0);
  assert.equal(scan.totals.unscanned_php_files, 1);
  assert.ok(scan.totals.unscanned_php_lines >= 600);
  assert.equal(scan.totals.unscanned_folders.legacy, scan.totals.unscanned_php_lines);
  assert.ok(scan.features.some((f) => f.id === 'smtp'));
  const draft = draftAssessment(scan, knowledge);
  assert.deepEqual(draft.covered.unreferenced, ['acme/unused-driver']);
  assert.ok(!draft.work.some((item) => item.id === 'package:acme/unused-driver'));
});
