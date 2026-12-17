/**
 * The report as one self-contained HTML file: no scripts, no external requests, laid out to
 * print to PDF on A4 or Letter. Everything that came from the assessed repository is escaped.
 */
import { fmt } from './report.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `
:root{--ink:#1d1a17;--soft:#5f5953;--line:#e6e0d8;--paper:#fff;--wash:#f7f4ef;--rust:#b7410e;
--port:#3f7d5c;--adapt:#c98a14;--rewrite:#b7410e;--package-rewrite:#7c2d12;--package-early:#8a5a9e;--package-crate:#4a78a8}
*{box-sizing:border-box}
html{background:var(--wash)}
body{margin:0 auto;max-width:960px;padding:40px 44px 56px;background:var(--paper);color:var(--ink);
font:14.5px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{font-size:30px;line-height:1.15;margin:6px 0 6px;letter-spacing:-.02em}
h1 span{color:var(--rust)}
h2{font-size:12px;letter-spacing:.09em;text-transform:uppercase;color:var(--soft);margin:38px 0 12px;padding-bottom:7px;border-bottom:1px solid var(--line);font-weight:650}
h3{font-size:14.5px;margin:0 0 3px}
p{margin:0 0 8px}
.eyebrow{font-size:12px;letter-spacing:.09em;text-transform:uppercase;color:var(--rust);font-weight:650}
.meta{color:var(--soft);font-size:13px}
.verdict{margin:22px 0 0;padding:20px 22px;border:1px solid var(--line);border-left:5px solid var(--tone);border-radius:6px;background:var(--wash)}
.verdict .labels{display:flex;gap:28px;flex-wrap:wrap;margin-bottom:10px}
.label small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--soft)}
.label b{font-size:17px}
.label b.tone{color:var(--tone)}
.headline{font-size:19px;line-height:1.3;font-weight:650;margin:0 0 6px;letter-spacing:-.01em}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:14px}
.kpi{border:1px solid var(--line);border-radius:6px;padding:13px 14px}
.kpi small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--soft)}
.kpi b{display:block;font-size:25px;letter-spacing:-.02em;margin:2px 0 1px;font-variant-numeric:tabular-nums}
.kpi span{font-size:12.5px;color:var(--soft);line-height:1.35;display:block}
.caption{font-size:12.5px;color:var(--soft);margin-top:8px}
.cols{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.card{border:1px solid var(--line);border-radius:6px;padding:13px 14px;font-size:13.5px}
.card .fig{margin-top:8px;padding-top:8px;border-top:1px dashed var(--line);font-size:12.5px;color:var(--soft)}
.card .fig b{color:var(--ink)}
ul{margin:0;padding-left:18px}
li{margin-bottom:5px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:16px}
.two h3{font-size:12.5px;color:var(--soft);font-weight:650;margin-bottom:6px}
.stack{display:flex;height:26px;border-radius:5px;overflow:hidden;margin:4px 0 12px}
.stack i{display:block;height:100%}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--soft);font-weight:650;text-align:left;padding:6px 8px;border-bottom:1px solid var(--line)}
td{padding:8px;border-bottom:1px solid var(--line);vertical-align:top}
td.n,th.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
td .sub{display:block;color:var(--soft);font-size:12.5px;line-height:1.4;margin-top:1px}
tr.total td{font-weight:650;border-top:2px solid var(--ink);border-bottom:0}
.tag{display:inline-block;font-size:11.5px;font-weight:650;padding:1px 8px;border-radius:99px;color:#fff;white-space:nowrap}
.dot{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:7px}
.diff{font-size:12.5px;white-space:nowrap}
.diff.high,.diff.very-high{color:var(--rust);font-weight:650}
.line{font-size:13px;color:var(--soft);margin-top:10px}
.foot{margin-top:34px;padding-top:12px;border-top:1px solid var(--line);font-size:12px;color:var(--soft)}
.foot a{color:inherit}
tr,.card,.kpi,.verdict,li{break-inside:avoid}
h2{break-after:avoid}
table.work td:first-child{width:56%}
.deps td:first-child{width:44%}.deps td{padding-top:5px;padding-bottom:5px}
table.work th,table.work td{padding-left:6px;padding-right:6px}
@page{size:auto;margin:14mm 13mm}
@media print{html{background:#fff}.foot{margin-top:10px;padding-top:6px;font-size:10px}body{max-width:none;padding:0;font-size:11.5px;line-height:1.42}h2{margin:20px 0 8px;font-size:10.5px}.kpi b{font-size:19px}h1{font-size:23px}.headline{font-size:15.5px}table,.card{font-size:11px}td .sub,.card .fig,.caption,.line,.kpi span{font-size:10.5px}td{padding:5px 6px}.deps td{padding-top:3px;padding-bottom:3px}.verdict{padding:14px 16px;margin-top:14px}.label b{font-size:14px}th{font-size:9.5px}.tag{font-size:9.5px}.diff{font-size:10.5px}.two h3{font-size:10.5px}h3{font-size:12px}}
@media (max-width:720px){body{padding:22px 16px}.kpis{grid-template-columns:1fr 1fr}.cols,.two{grid-template-columns:1fr}}
`;

const tag = (kind, label) => `<span class="tag" style="background:var(--${kind})">${esc(label)}</span>`;
const money = (item) => `<td class="n">${fmt.hours(item.engineer_hours)}</td><td class="n">${fmt.tokens(item.tokens)}</td><td class="n">${fmt.money(item.cost)}</td>`;

function evidenceCard(title, block, pick) {
  const m = block.measurements?.[pick];
  const figure = m
    ? `<div class="fig"><b>${esc(m.rust)}</b> against <b>${esc(m.php)}</b> on PHP. ${esc(m.who)}.</div>`
    : `<div class="fig">${esc(block.points?.[0]?.text ?? '')}</div>`;
  return `<div class="card"><h3>${esc(title)}</h3>${esc(block.headline)}${figure}</div>`;
}

/**
 * @param {object} r report from buildReport
 * @returns {string} a complete HTML document
 */
export function renderHtml(r) {
  const est = r.estimate;
  const tone = { feasible: '#3f7d5c', 'feasible-with-rewrites': '#c98a14', 'not-yet': '#b7410e' }[r.verdict.feasibility];
  const workRow = (item, withTag) => `<tr><td><b>${esc(item.title)}</b>${withTag ? ` ${tag(item.kind, item.kind_label)}` : ''}<span class="sub">${esc(item.note)}</span></td>${withTag ? '' : `<td>${tag(item.kind, item.kind_label)}</td>`}<td class="diff ${item.difficulty}">${esc(item.difficulty_label)}</td><td class="n">${fmt.int(item.php_lines)}</td><td class="n">${fmt.hours(item.engineer_hours)}</td><td class="n">${fmt.money(item.cost)}</td></tr>`;
  const sum = (items) => items.reduce((acc, item) => ({ engineer_hours: acc.engineer_hours + item.engineer_hours, tokens: acc.tokens + item.tokens, cost: acc.cost + item.cost }), { engineer_hours: 0, tokens: 0, cost: 0 });
  const major = r.unproven.filter((item) => item.engineer_hours >= r.minor_hours);
  const minor = r.unproven.filter((item) => item.engineer_hours < r.minor_hours);
  const models = est.by_model.map((m) => `<tr><td>${m.id === est.model.id ? `<b>${esc(m.label)}</b>` : esc(m.label)}</td><td class="n">${fmt.money(m.cost)}</td><td>${esc(m.engineer_time)}</td></tr>`).join('');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(r.app.name)}: Laravel Rust migration assessment</title><style>${CSS}</style></head>
<body style="--tone:${tone}">
<header>
<div class="eyebrow">Migration assessment</div>
<h1>${esc(r.app.name)} <span>→</span> Laravel Rust</h1>
<div class="meta">${esc(r.app.summary)}</div>
<div class="meta">${esc(r.generated)} · from Laravel PHP ${esc(r.app.laravel ?? '')} to Laravel Rust ${esc(r.target.version)} · ${fmt.int(r.php_lines)} lines of PHP assessed</div>
</header>

<section class="verdict">
<div class="labels">
<div class="label"><small>Feasibility</small><b class="tone">${esc(r.verdict.feasibility_label)}</b></div>
<div class="label"><small>Difficulty</small><b>${esc(r.verdict.difficulty_label)}</b></div>
</div>
<p class="headline">${esc(r.verdict.headline)}</p>
<p>${esc(r.verdict.summary)}</p>
</section>

<section>
<div class="kpis">
<div class="kpi"><small>Engineer time</small><b>${fmt.hours(est.total.engineer_hours)}</b><span>directing and reviewing agents</span></div>
<div class="kpi"><small>Duration</small><b>${esc(fmt.weeks(est.weeks))}</b><span>assuming ${est.engineers} engineer${est.engineers > 1 ? 's' : ''} on it</span></div>
<div class="kpi"><small>Agent cost</small><b>${fmt.money(est.total.cost)}</b><span>${fmt.tokens(est.total.tokens)} tokens on ${esc(est.model.label)}</span></div>
<div class="kpi"><small>No mature Rust equivalent</small><b>${fmt.pct(est.unproven_share)}</b><span>share of total effort</span></div>
</div>
<p class="caption">Indicative estimate.${est.engineer_cost ? ` Engineer time at $${esc(r.team.hourly_rate)} per hour: ${fmt.money(est.engineer_cost)}.` : ' Agent cost covers model usage only; engineer time is not priced.'}</p>
</section>

<section>
<h2>Rationale</h2>
<div class="cols">
${evidenceCard('Lower memory use', r.evidence.memory, 0)}
${evidenceCard('Type and memory safety', r.evidence.safety)}
${evidenceCard('Higher throughput', r.evidence.performance, 1)}
</div>
<div class="two">
<div><h3>Expected gains for this application</h3><ul>${r.benefits.map((b) => `<li><b>${esc(b.title)}.</b> ${esc(b.text)}</li>`).join('')}</ul></div>
<div><h3>Ongoing costs</h3><ul>${r.evidence.costs_beyond_the_port.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul></div>
</div>
<p class="caption">Reference figures are published measurements of small applications, not forecasts for this one.</p>
</section>

<section>
<h2>Effort by type of work</h2>
<div class="stack">${r.kinds.map((k) => `<i style="width:${(k.share * 100).toFixed(2)}%;background:var(--${k.kind})" title="${esc(k.label)}"></i>`).join('')}</div>
<table>
<tr><th>Type of work</th><th class="n">Share</th><th class="n">Engineer time</th><th class="n">Tokens</th><th class="n">Agent cost</th></tr>
${r.kinds.map((k) => `<tr><td><span class="dot" style="background:var(--${k.kind})"></span><b>${esc(k.label)}</b><span class="sub">${esc(k.meaning)}</span></td><td class="n">${fmt.pct(k.share)}</td>${money(k)}</tr>`).join('')}
<tr><td><span class="dot" style="background:var(--line)"></span><b>Verification and cutover</b><span class="sub">Parallel running, data compatibility checks and the switch-over (${fmt.pct(r.method.cutover)} allowance).</span></td><td class="n"></td>${money(est.cutover)}</tr>
<tr class="total"><td>Total, including phase planning</td><td class="n"></td>${money(est.total)}</tr>
</table>
</section>

<section>
<h2>Application code</h2>
<table class="work">
<tr><th>Part</th><th>Work</th><th>Difficulty</th><th class="n">PHP lines</th><th class="n">Engineer</th><th class="n">Agent cost</th></tr>
${r.application.map((item) => workRow(item, false)).join('')}
</table>
</section>

${r.unproven.length ? `<section>
<h2>No mature Rust equivalent</h2>
<p class="line" style="margin:0 0 8px">None of these prevents the migration. Each is implemented natively in Rust, or built on an immature crate that must first be verified.</p>
<table class="work">
<tr><th>Capability</th><th>Difficulty</th><th class="n">Lines</th><th class="n">Engineer</th><th class="n">Agent cost</th></tr>
${major.map((item) => workRow(item, true)).join('')}${minor.length ? `<tr><td><b>${minor.length} smaller items</b><span class="sub">${esc(minor.map((item) => item.title).join(', '))}</span></td><td></td><td class="n">${fmt.int(minor.reduce((n, item) => n + item.php_lines, 0))}</td><td class="n">${fmt.hours(sum(minor).engineer_hours)}</td><td class="n">${fmt.money(sum(minor).cost)}</td></tr>` : ''}
<tr class="total"><td>Total, ${r.unproven.length} items</td><td></td><td></td><td class="n">${fmt.hours(sum(r.unproven).engineer_hours)}</td><td class="n">${fmt.money(sum(r.unproven).cost)}</td></tr>
</table>
</section>` : ''}

${r.crates.length || r.covered.builtin ? `<section>
<h2>Dependencies with an established Rust replacement</h2>
<table class="work deps">
<tr><th>Dependency</th><th>Rust replacement</th><th class="n">Engineer</th><th class="n">Agent cost</th></tr>
${r.crates.map((item) => `<tr><td><b>${esc(item.title)}</b></td><td>${esc(item.rust)}</td><td class="n">${fmt.hours(item.engineer_hours)}</td><td class="n">${fmt.money(item.cost)}</td></tr>`).join('')}${r.covered.builtin ? `<tr><td><b>${r.covered.builtin} further packages</b></td><td>Covered by the framework</td><td class="n">none</td><td class="n">none</td></tr>` : ''}${r.covered.not_needed ? `<tr><td><b>${r.covered.not_needed} packages</b></td><td>Not required after migration</td><td class="n">none</td><td class="n">none</td></tr>` : ''}
${r.crates.length ? `<tr class="total"><td>Total integration</td><td></td><td class="n">${fmt.hours(sum(r.crates).engineer_hours)}</td><td class="n">${fmt.money(sum(r.crates).cost)}</td></tr>` : ''}
</table>
</section>` : ''}

<section>
<h2>Phased plan</h2>
<table class="work">
<tr><th>Phase</th><th class="n">Engineer</th><th class="n">Tokens</th><th class="n">Cost</th></tr>
${r.phases.map((p) => `<tr><td><b>${esc(p.id)}. ${esc(p.title)}</b><span class="sub">${esc(p.goal)} <b>Exit:</b> ${esc(p.done_when)}</span></td>${money(p)}</tr>`).join('')}
</table>
</section>

<section>
<h2>Risks${r.questions.length ? ' and open questions' : ''}</h2>
<div class="${r.questions.length ? 'two' : ''}" style="margin-top:0">
<div><ul>${r.risks.map((risk) => `<li><b>${esc(risk.title)}.</b> ${esc(risk.text)}</li>`).join('')}</ul></div>
${r.questions.length ? `<div><h3>Open questions</h3><ul>${r.questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></div>` : ''}
</div>
<p class="line"><b>Reassess when:</b> ${esc(r.verdict.revisit)}</p>
</section>

<section>
<h2>Basis of estimate</h2>
<div class="two" style="margin-top:0">
<div style="font-size:13px;color:var(--soft)">
<p>Sizes are measured; type of work and difficulty are assessed from the code and the Laravel Rust documentation. Token use scales from ${esc(r.method.pilot)}, weighted for rewrites and difficulty. Engineer time assumes review at ${r.method.review_rate} lines of Rust per hour and ${r.method.hours_per_week} focused hours per week. A less capable model costs less to run but needs more engineer review, the larger cost; the labels are indicative.</p>
<p>${esc(r.stability)}${r.target.changes ? ` ${esc(r.target.changes)}` : ''}</p>
</div>
<div><table><tr><th>Model</th><th class="n">Agent cost</th><th>Engineer time</th></tr>${models}</table></div>
</div>
</section>

<div class="foot">Prepared with PHerris, an open-source assessment plugin for Claude Code and Codex. Unofficial; not affiliated with Laravel.</div>
</body></html>
`;
}
