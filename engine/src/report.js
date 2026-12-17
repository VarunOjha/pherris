/**
 * Builds the one view of an assessment that both the terminal report and the HTML report print.
 */
import { estimate, feasibilityHint } from './estimate.js';
import { DIFFICULTY, FEASIBILITY } from './validate.js';

export const fmt = {
  int: (n) => Math.round(n).toLocaleString('en-US'),
  hours: (n) => `${(n < 100 ? Math.max(1, Math.round(n)) : Math.round(n / 5) * 5).toLocaleString('en-US')} h`,
  money: (n) => (n < 10 ? 'under $10' : `$${(n < 1000 ? Math.round(n) : Math.round(n / 10) * 10).toLocaleString('en-US')}`),
  tokens: (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B` : n >= 1e6 ? `${Math.round(n / 1e6)}M` : 'under 1M'),
  pct: (n) => `${Math.round(n * 100)}%`,
  weeks: (n) => (n < 1 ? 'under 1 week' : n < 8 ? `${Math.round(n * 2) / 2} weeks` : n < 78 ? `${Math.round(n)} weeks` : `${(n / 52).toFixed(1)} years`),
};

const KIND_ORDER = ['port', 'adapt', 'rewrite', 'package-rewrite', 'package-early', 'package-crate'];
/** Work with no mature Rust equivalent: what the reader has to look at. */
const UNPROVEN = new Set(['rewrite', 'package-rewrite', 'package-early']);

/**
 * @param {object} assessment a valid assessment
 * @param {{estimation: object, models: object, framework: object, benefits: object}} knowledge
 * @returns {object} report view
 */
export function buildReport(assessment, knowledge) {
  const est = estimate(assessment, knowledge);
  const figures = new Map(est.items.map((item) => [item.id, item]));
  const kinds = knowledge.estimation.kinds;
  const rows = assessment.work.map((item) => ({
    ...item,
    kind_label: kinds[item.kind].label,
    difficulty_label: DIFFICULTY[item.difficulty],
    ...figures.get(item.id),
  }));
  const byHours = (a, b) => b.engineer_hours - a.engineer_hours;
  const itemHours = est.items.reduce((sum, item) => sum + item.engineer_hours, 0);

  return {
    generated: new Date().toISOString().slice(0, 10),
    app: assessment.app,
    target: assessment.target,
    stability: knowledge.framework.stability,
    verdict: {
      ...assessment.verdict,
      feasibility_label: FEASIBILITY[assessment.verdict.feasibility],
      difficulty_label: DIFFICULTY[assessment.verdict.difficulty],
      hint: feasibilityHint(est.unproven_share, knowledge.estimation),
    },
    estimate: est,
    php_lines: assessment.app.php_lines ?? rows.filter((item) => !item.package && !item.feature).reduce((sum, item) => sum + item.php_lines, 0),
    kinds: KIND_ORDER.filter((kind) => est.kinds[kind].items > 0).map((kind) => ({
      kind,
      label: kinds[kind].label,
      meaning: kinds[kind].meaning,
      share: itemHours ? est.kinds[kind].engineer_hours / itemHours : 0,
      ...est.kinds[kind],
    })),
    application: rows.filter((item) => !UNPROVEN.has(item.kind) && item.kind !== 'package-crate'),
    unproven: rows.filter((item) => UNPROVEN.has(item.kind)).sort(byHours),
    minor_hours: 24,
    crates: rows.filter((item) => item.kind === 'package-crate').sort(byHours),
    covered: { builtin: assessment.covered?.builtin?.length ?? 0, not_needed: (assessment.covered?.not_needed?.length ?? 0) + (assessment.covered?.unreferenced?.length ?? 0) },
    phases: assessment.phases.map((phase, index) => ({
      ...phase,
      ...est.phases[phase.id],
      scope: [
        ...rows.filter((item) => item.phase === phase.id).sort(byHours).map((item) => item.title),
        ...(index === assessment.phases.length - 1 ? ['side-by-side run, data checks and cutover'] : []),
      ],
    })),
    benefits: assessment.benefits,
    evidence: knowledge.benefits,
    risks: assessment.risks,
    questions: assessment.questions ?? [],
    team: assessment.team,
    method: {
      pilot: knowledge.estimation.pilot.summary,
      contingency: knowledge.estimation.contingency,
      review_rate: knowledge.estimation.engineer.review_rust_lines_per_hour,
      hours_per_week: knowledge.estimation.engineer.focused_hours_per_week,
      cutover: knowledge.estimation.cutover.engineer_share,
    },
  };
}
