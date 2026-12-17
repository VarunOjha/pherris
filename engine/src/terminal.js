/**
 * The report as plain text for a terminal, 78 columns wide. Colour only when asked for.
 */
import { fmt } from './report.js';

const WIDTH = 78;

function wrap(text, width, indent = '') {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    if (line && (line + ' ' + word).length > width) {
      lines.push(indent + line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(indent + line);
  return lines;
}

const cut = (text, width) => (text.length > width ? `${text.slice(0, width - 1)}…` : text);
const left = (text, width) => cut(String(text), width).padEnd(width);
const right = (text, width) => String(text).padStart(width);
const bar = (share, width) => '█'.repeat(Math.round(share * width)).padEnd(width, '░');

/**
 * @param {object} report from buildReport
 * @param {{color?: boolean, htmlPath?: string}} [options]
 * @returns {string}
 */
export function renderTerminal(report, options = {}) {
  const paint = (code, text) => (options.color ? `\u001b[${code}m${text}\u001b[0m` : text);
  const bold = (text) => paint('1', text);
  const dim = (text) => paint('2', text);
  const tone = { feasible: '32', 'feasible-with-rewrites': '33', 'not-yet': '31' }[report.verdict.feasibility];
  const est = report.estimate;
  const out = [];
  const heading = (title) => out.push('', bold(`  ${title.toUpperCase()}`), dim(`  ${'─'.repeat(WIDTH - 4)}`));

  const title = `${report.app.name}  →  Laravel Rust ${report.target.version}`;
  out.push(`╭${'─'.repeat(WIDTH - 2)}╮`);
  out.push(`│ ${left('PHerris · migration assessment', WIDTH - 15)}${right(report.generated, 11)} │`);
  out.push(`│ ${bold(left(title, WIDTH - 4))} │`);
  out.push(`╰${'─'.repeat(WIDTH - 2)}╯`);
  out.push('');
  out.push(`  Feasibility   ${paint(`1;${tone}`, report.verdict.feasibility_label)}`);
  out.push(`  Difficulty    ${bold(report.verdict.difficulty_label)}`);
  out.push('');
  out.push(...wrap(report.verdict.headline, WIDTH - 4, '  ').map(bold));
  out.push(...wrap(report.verdict.summary, WIDTH - 4, '  '));

  heading('Estimate');
  out.push(`  Engineer time    ${bold(right(fmt.hours(est.total.engineer_hours), 10))}   about ${fmt.weeks(est.weeks)}, assuming ${est.engineers} engineer${est.engineers > 1 ? 's' : ''}`);
  out.push(`  Agent cost       ${bold(right(fmt.money(est.total.cost), 10))}   ${fmt.tokens(est.total.tokens)} tokens on ${est.model.label}`);
  out.push(`  No Rust equivalent ${right(fmt.pct(est.unproven_share), 8)}   of total effort`);
  if (est.engineer_cost) out.push(`  Engineer cost    ${right(fmt.money(est.engineer_cost), 10)}   at $${report.team.hourly_rate} an hour`);
  else out.push(dim('  Engineer time is not priced.'));

  heading('Effort by type of work');
  for (const kind of report.kinds) {
    out.push(`  ${left(kind.label, 23)}${bar(kind.share, 17)} ${right(fmt.pct(kind.share), 4)} ${right(fmt.hours(kind.engineer_hours), 9)} ${right(fmt.money(kind.cost), 9)}`);
  }

  if (report.unproven.length) {
    heading(`No mature Rust equivalent · ${report.unproven.length} items`);
    const shown = report.unproven.filter((item) => item.engineer_hours >= report.minor_hours).slice(0, 8);
    for (const item of shown) {
      out.push(`  ${left(item.title, 36)} ${dim(left(item.package && item.kind === 'package-rewrite' ? 'Package rewrite' : item.kind === 'package-early' ? 'Early-stage crate' : 'Native rewrite', 18))}${right(fmt.hours(item.engineer_hours), 8)} ${right(fmt.money(item.cost), 9)}`);
    }
    const rest = report.unproven.length - shown.length;
    if (rest > 0) out.push(dim(`  plus ${rest} smaller item${rest > 1 ? 's' : ''}`));
  }
  const pkg = [];
  if (report.crates.length) pkg.push(`${report.crates.length} packages have an established Rust crate`);
  if (report.covered.builtin) pkg.push(`${report.covered.builtin} are covered by the framework`);
  if (pkg.length) out.push('', ...wrap(`${pkg.join('; ')}.`, WIDTH - 4, '  ').map(dim));

  heading('Phased plan');
  for (const phase of report.phases) {
    out.push(`  ${phase.id}  ${left(phase.title, 38)}${right(fmt.hours(phase.engineer_hours), 9)} ${right(fmt.tokens(phase.tokens), 7)} ${right(fmt.money(phase.cost), 9)}`);
  }

  heading('Rationale');
  for (const benefit of report.benefits) out.push(...wrap(`• ${bold(benefit.title)}: ${benefit.text}`, WIDTH - 6, '  ').map((line, index) => (index ? `  ${line}` : line)));

  heading('Principal risks');
  for (const risk of report.risks) out.push(...wrap(`• ${bold(risk.title)}: ${risk.text}`, WIDTH - 6, '  ').map((line, index) => (index ? `  ${line}` : line)));

  out.push('');
  out.push(...wrap(`Reassess when: ${report.verdict.revisit}`, WIDTH - 4, '  '));
  out.push('');
  out.push(...wrap('Indicative estimate, not a quotation. PHerris is unofficial and not affiliated with Laravel.', WIDTH - 4, '  ').map(dim));
  if (options.htmlPath) out.push('', `  Full report: ${options.htmlPath}`);
  return `${out.join('\n')}\n`;
}
