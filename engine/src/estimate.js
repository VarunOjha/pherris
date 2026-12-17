/**
 * The estimated half of an assessment. Every hour, token and dollar in a report is computed
 * here from the work items and the constants in knowledge/estimation.json.
 */
const TOKEN_TYPES = ['input', 'cache_write', 'cache_read', 'output'];

function price(tokens, model) {
  return TOKEN_TYPES.reduce((sum, type) => sum + (tokens[type] * model[type]) / 1e6, 0);
}

const add = (target, source) => {
  for (const key of ['engineer_hours', 'agent_hours', 'tokens', 'cost', 'php_lines']) target[key] += source[key];
};
const empty = () => ({ engineer_hours: 0, agent_hours: 0, tokens: 0, cost: 0, php_lines: 0, items: 0 });

/**
 * @param {object} assessment a valid assessment
 * @param {{estimation: object, models: object}} knowledge
 * @returns {object} per-item, per-kind, per-phase and total figures; all include the contingency
 */
export function estimate(assessment, knowledge) {
  const { estimation, models } = knowledge;
  const model = models.models.find((entry) => entry.id === assessment.model) ?? models.models.find((entry) => entry.id === models.default);
  const contingency = 1 + estimation.contingency;
  const eng = estimation.engineer;
  const units = (item) => item.php_lines * estimation.kinds[item.kind].tokens * estimation.difficulty[item.difficulty];
  const totalUnits = assessment.work.reduce((sum, item) => sum + units(item), 0);
  const scale = Math.min(estimation.scale.cap, Math.max(1, (totalUnits / estimation.scale.reference_lines) ** estimation.scale.exponent));

  const byType = Object.fromEntries(TOKEN_TYPES.map((type) => [type, 0]));
  const items = assessment.work.map((item) => {
    const u = units(item) * scale * contingency;
    const tokens = Object.fromEntries(TOKEN_TYPES.map((type) => [type, u * estimation.pilot.tokens_per_php_line[type]]));
    for (const type of TOKEN_TYPES) byType[type] += tokens[type];
    const review = (item.php_lines * eng.rust_lines_per_php_line * estimation.kinds[item.kind].review * estimation.difficulty[item.difficulty]) / eng.review_rust_lines_per_hour;
    return {
      id: item.id,
      kind: item.kind,
      phase: item.phase,
      php_lines: item.php_lines,
      engineer_hours: (review + Math.min(estimation.kinds[item.kind].setup_hours, 2 + item.php_lines / 50)) * contingency,
      agent_hours: (u * estimation.pilot.agent_seconds_per_php_line) / 3600,
      tokens: TOKEN_TYPES.reduce((sum, type) => sum + tokens[type], 0),
      cost: price(tokens, model),
    };
  });

  const total = empty();
  const kinds = Object.fromEntries(Object.keys(estimation.kinds).map((kind) => [kind, empty()]));
  const phases = Object.fromEntries(assessment.phases.map((phase) => [phase.id, empty()]));
  for (const item of items) {
    for (const bucket of [total, kinds[item.kind], phases[item.phase]]) {
      add(bucket, item);
      bucket.items += 1;
    }
  }
  const itemHours = items.reduce((sum, item) => sum + item.engineer_hours, 0);
  // Side-by-side running, data checks and the cutover have no lines of code to size them by:
  // they are an allowance on top of the work items, carried by the last phase.
  const share = estimation.cutover;
  const cutoverTokens = Object.fromEntries(TOKEN_TYPES.map((type) => [type, byType[type] * share.token_share]));
  for (const type of TOKEN_TYPES) byType[type] += cutoverTokens[type];
  const cutover = {
    engineer_hours: itemHours * share.engineer_share,
    agent_hours: total.agent_hours * share.token_share,
    tokens: total.tokens * share.token_share,
    cost: price(cutoverTokens, model),
    php_lines: 0,
  };
  const last = phases[assessment.phases[assessment.phases.length - 1].id];
  add(last, cutover);
  add(total, cutover);
  const phaseOverhead = eng.hours_per_phase * contingency;
  for (const phase of Object.values(phases)) phase.engineer_hours += phaseOverhead;
  total.engineer_hours += phaseOverhead * assessment.phases.length;

  const unproven = ['rewrite', 'package-rewrite', 'package-early'].reduce((sum, kind) => sum + kinds[kind].engineer_hours, 0);
  const engineers = Math.max(1, assessment.team?.engineers ?? 1);
  const rate = assessment.team?.hourly_rate ?? null;

  return {
    model: { id: model.id, label: model.label, tool: model.tool },
    contingency: estimation.contingency,
    scale,
    items,
    kinds,
    phases,
    total,
    cutover,
    unproven_share: itemHours ? unproven / itemHours : 0,
    engineers,
    weeks: total.engineer_hours / (engineers * eng.focused_hours_per_week),
    engineer_cost: rate ? total.engineer_hours * rate : null,
    by_model: models.models.map((entry) => ({ id: entry.id, label: entry.label, tool: entry.tool, cost: price(byType, entry), engineer_time: engineerTimeLabel(entry, model) })),
  };
}

/** What the share of work without a mature Rust equivalent suggests; the agent's verdict may differ and says why. */
export function feasibilityHint(share, estimation) {
  if (share < estimation.verdict_hint.unproven_share_feasible) return 'feasible';
  if (share < estimation.verdict_hint.unproven_share_not_yet) return 'feasible-with-rewrites';
  return 'not-yet';
}

/** How engineer time would compare with the estimate if this model did the work instead of the assessed one. A label, not a measurement. */
function engineerTimeLabel(entry, assessed) {
  if (!entry.tier || !assessed.tier) return 'Not rated';
  const gap = entry.tier - assessed.tier;
  if (gap < 0) return 'Lower';
  if (gap === 0) return 'As estimated';
  return gap === 1 ? 'Higher' : 'Much higher';
}
