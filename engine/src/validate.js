/**
 * Checks an assessment before a report is made from it: complete, allowed values, and short
 * enough to stay readable. It cannot check that a judgement is right.
 */
export const FEASIBILITY = {
  feasible: 'Feasible',
  'feasible-with-rewrites': 'Feasible, with native rewrites',
  'not-yet': 'Not advisable yet',
};
export const DIFFICULTY = { low: 'Low', moderate: 'Moderate', high: 'High', 'very-high': 'Very high' };

const LIMITS = { headline: 110, summary: 320, revisit: 170, note: 120, benefit: 190, risk: 190, question: 130, app_summary: 160, goal: 120 };
const hasTodo = (value) => typeof value !== 'string' || value.trim() === '' || /\bTODO\b/.test(value);

/**
 * @param {object} assessment
 * @param {{estimation: object, models: object}} knowledge
 * @returns {string[]} problems; empty when the assessment can be reported
 */
export function validate(assessment, knowledge) {
  const problems = [];
  const text = (value, where, limit) => {
    if (hasTodo(value)) problems.push(`${where}: not written yet`);
    else if (limit && value.length > limit) problems.push(`${where}: ${value.length} characters, the limit is ${limit}. Shorten it; the report is read by people in a hurry.`);
  };
  if (assessment?.schema !== 2) return ['schema: expected 2 (an assessment written by this version of PHerris)'];

  text(assessment.app?.name, 'app.name');
  text(assessment.app?.summary, 'app.summary', LIMITS.app_summary);
  text(assessment.target?.version, 'target.version');
  if ((assessment.target?.changes ?? '').length > 160) problems.push('target.changes: the limit is 160 characters');
  if (!knowledge.models.models.some((model) => model.id === assessment.model)) {
    problems.push(`model: "${assessment.model}" is not in knowledge/models.json (${knowledge.models.models.map((model) => model.id).join(', ')})`);
  }
  const verdict = assessment.verdict ?? {};
  if (!FEASIBILITY[verdict.feasibility]) problems.push(`verdict.feasibility: one of ${Object.keys(FEASIBILITY).join(', ')}`);
  if (!DIFFICULTY[verdict.difficulty]) problems.push(`verdict.difficulty: one of ${Object.keys(DIFFICULTY).join(', ')}`);
  text(verdict.headline, 'verdict.headline', LIMITS.headline);
  text(verdict.summary, 'verdict.summary', LIMITS.summary);
  text(verdict.revisit, 'verdict.revisit', LIMITS.revisit);

  const phases = Array.isArray(assessment.phases) ? assessment.phases : [];
  if (phases.length < 2 || phases.length > 7) problems.push('phases: between 2 and 7 phases');
  const phaseIds = new Set(phases.map((phase) => phase.id));
  phases.forEach((phase, index) => {
    text(phase.title, `phases[${index}].title`, 60);
    text(phase.goal, `phases[${index}].goal`, LIMITS.goal);
    text(phase.done_when, `phases[${index}].done_when`, LIMITS.goal);
  });

  const work = Array.isArray(assessment.work) ? assessment.work : [];
  if (work.length === 0) problems.push('work: no work items');
  if (work.length > 40) problems.push(`work: ${work.length} items; merge small ones until there are at most 40`);
  for (const phase of phases.slice(0, -1)) {
    if (!work.some((item) => item.phase === phase.id)) problems.push(`phases: phase ${phase.id} (${phase.title}) has no work items; move work into it or remove it`);
  }
  const seen = new Set();
  work.forEach((item, index) => {
    const where = `work[${index}] (${item.id ?? '?'})`;
    if (!item.id || seen.has(item.id)) problems.push(`${where}: id missing or repeated`);
    seen.add(item.id);
    text(item.title, `${where}.title`, 60);
    if (!knowledge.estimation.kinds[item.kind]) problems.push(`${where}.kind: one of ${Object.keys(knowledge.estimation.kinds).join(', ')}`);
    if (!(item.difficulty in knowledge.estimation.difficulty)) problems.push(`${where}.difficulty: one of ${Object.keys(knowledge.estimation.difficulty).join(', ')}`);
    if (!Number.isFinite(item.php_lines) || item.php_lines < 0) problems.push(`${where}.php_lines: a number of lines, 0 or more`);
    if (!phaseIds.has(item.phase)) problems.push(`${where}.phase: no phase with id ${item.phase}`);
    text(item.note, `${where}.note`, LIMITS.note);
    if (typeof item.note === 'string' && item.note.trim().length < 15) problems.push(`${where}.note: say in a sentence what is done`);
    if (item.package) {
      if (['package-crate', 'package-early'].includes(item.kind) && hasTodo(item.rust)) problems.push(`${where}.rust: name the Rust crate that replaces it`);
      if (!String(item.kind).startsWith('package-')) problems.push(`${where}.kind: a package is package-crate, package-early or package-rewrite; remove the item if the package needs no work`);
    }
  });

  const list = (name, min, max, limit) => {
    const entries = Array.isArray(assessment[name]) ? assessment[name] : [];
    if (entries.length < min || entries.length > max) problems.push(`${name}: between ${min} and ${max} entries, found ${entries.length}`);
    entries.forEach((entry, index) => {
      text(entry.title, `${name}[${index}].title`, 50);
      text(entry.text, `${name}[${index}].text`, limit);
    });
  };
  list('benefits', 2, 4, LIMITS.benefit);
  list('risks', 2, 5, LIMITS.risk);
  const questions = assessment.questions ?? [];
  if (questions.length > 4) problems.push('questions: at most 4');
  questions.forEach((question, index) => text(question, `questions[${index}]`, LIMITS.question));
  const engineers = assessment.team?.engineers;
  if (!Number.isInteger(engineers) || engineers < 1) problems.push('team.engineers: a whole number, 1 or more');
  return problems;
}
