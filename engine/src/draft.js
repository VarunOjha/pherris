/**
 * Turns a scan into the first draft of an assessment: one work item per component, per
 * framework feature that has to be rebuilt, and per package. The agent then corrects it
 * from what it reads in the code and writes the judgement fields marked TODO.
 */
const TODO = 'TODO';

export const DEFAULT_PHASES = [
  { id: 1, title: 'Foundation', goal: 'The Rust application boots against a copy of the production database.', done_when: 'Models load production data and migrations reproduce the schema.' },
  { id: 2, title: 'Native rewrites', goal: 'Capabilities without a mature Rust equivalent exist as tested Rust code.', done_when: 'Each rewrite passes tests derived from the PHP behaviour.' },
  { id: 3, title: 'Business logic', goal: 'Services, jobs, events and messages run in Rust.', done_when: 'Background work produces the same results as PHP on the same inputs.' },
  { id: 4, title: 'HTTP and interface', goal: 'Every route is served from Rust with an unchanged contract.', done_when: 'The ported test suite passes and responses match PHP on recorded traffic.' },
  { id: 5, title: 'Verification and cutover', goal: 'Both applications run side by side, then traffic moves to Rust.', done_when: 'Rust has served production traffic for an agreed period and PHP is retired.' },
];

const COMPONENT_PHASE = { data: 1, config: 1, logic: 3, background: 3, messages: 3, http: 4, views: 4, livewire: 4, tests: 4 };

function packageLines(pkg, sizing, kind) {
  if (kind === 'package-crate') return Math.max(sizing.wiring_min_lines, pkg.files_using * sizing.wiring_lines_per_importing_file);
  const total = pkg.lines ?? sizing.assumed_package_lines[pkg.scope ?? 'feature'];
  const ceiling = Math.max(sizing.used_min_lines, total * sizing.used_max_share_of_package);
  // An application built on a subsystem uses most of it, however few files import it.
  const used = pkg.scope === 'subsystem' ? ceiling : Math.max(sizing.used_min_lines, pkg.files_using * sizing.used_lines_per_importing_file);
  const lines = Math.min(used, ceiling);
  // An early-stage crate saves about half of a rewrite: the rest is verifying it and filling gaps.
  return Math.round(kind === 'package-early' ? lines / 2 : lines);
}

/**
 * @param {object} scan result of scanApp
 * @param {{framework: object, estimation: object, models: object}} knowledge
 * @returns {object} draft assessment
 */
export function draftAssessment(scan, knowledge) {
  const { framework, estimation } = knowledge;
  const work = [];

  for (const component of scan.components) {
    if (component.lines === 0) continue;
    const info = framework.components[component.id];
    work.push({
      id: component.id,
      title: info.title,
      kind: info.kind,
      difficulty: info.difficulty,
      php_lines: component.lines,
      phase: COMPONENT_PHASE[component.id],
      note: info.what,
      basis: `${component.files.toLocaleString('en-US')} files, ${component.lines.toLocaleString('en-US')} lines (measured)`,
    });
  }

  for (const found of scan.features) {
    const feature = framework.features.find((entry) => entry.id === found.id);
    // Without translation files the application only wraps literals; the loader is not needed.
    const base = feature.id === 'localization' && scan.totals.translation_files === 0 ? Math.min(feature.base_lines, 100) : feature.base_lines;
    const lines = Math.round(base + feature.per_use_lines * found.uses);
    work.push({
      id: `feature:${feature.id}`,
      feature: feature.id,
      title: feature.title,
      kind: feature.kind,
      difficulty: feature.difficulty,
      php_lines: lines,
      phase: 2,
      note: feature.approach,
      basis: `${found.uses.toLocaleString('en-US')} uses in ${found.files.toLocaleString('en-US')} files (measured); sized as ${base} lines once plus ${feature.per_use_lines} per use`,
      examples: found.examples,
    });
  }

  const folded = [];
  const hasLivewireItem = work.some((item) => item.id === 'livewire');
  const unreferenced = [];
  for (const pkg of scan.packages) {
    if (pkg.dev || pkg.status === 'builtin' || pkg.status === 'not-needed') continue;
    // The Livewire components item already carries the cost of replacing Livewire.
    if (hasLivewireItem && pkg.name.toLowerCase() === 'livewire/livewire') {
      folded.push(pkg.name);
      continue;
    }
    // No import found: usually a driver, a transitive pin or dead weight. The agent confirms.
    if (pkg.status !== 'crate' && pkg.import_detection && pkg.files_using === 0 && pkg.test_files_using === 0) {
      unreferenced.push(pkg.name);
      continue;
    }
    const kind = pkg.status !== 'crate' ? 'package-rewrite' : pkg.maturity === 'early' ? 'package-early' : 'package-crate';
    const sized = pkg.lines ? `package is ${pkg.lines.toLocaleString('en-US')} lines in vendor/` : 'package size assumed (vendor/ not installed)';
    work.push({
      id: `package:${pkg.name}`,
      package: pkg.name,
      title: pkg.name,
      kind,
      difficulty: 'moderate',
      php_lines: packageLines(pkg, estimation.package_sizing, kind),
      phase: 2,
      rust: pkg.rust,
      note: pkg.status === 'unknown' ? `${TODO}: not in the PHerris package map. Look for a Rust equivalent, then set kind.` : `${TODO}: say what is done. Known: ${pkg.note}`,
      basis: `imported in ${pkg.files_using} application files and ${pkg.test_files_using} test files (measured)${pkg.listed_as_dev ? '; listed under require-dev but used at run time' : ''}; ${kind === 'package-crate' ? 'wiring only' : `${sized}, sized for the part the application uses${kind === 'package-early' ? ', halved because a young crate exists' : ''}`}`,
      examples: pkg.examples,
    });
  }

  return {
    schema: 2,
    app: { name: scan.app.name, laravel: scan.app.laravel, php_lines: scan.totals.php_lines, summary: TODO },
    target: { version: framework.checked_version, checked_on: framework.checked_on, changes: '' },
    model: knowledge.models.default,
    team: { engineers: 2, hourly_rate: null, note: 'engineers is an assumption unless the user gave a team size' },
    verdict: { feasibility: TODO, difficulty: TODO, headline: TODO, summary: TODO, revisit: TODO },
    phases: DEFAULT_PHASES.filter((phase, index) => index === DEFAULT_PHASES.length - 1 || work.some((item) => item.phase === phase.id)),
    work,
    benefits: [{ title: TODO, text: TODO }],
    risks: [{ title: TODO, text: TODO }],
    questions: [],
    covered: {
      note: 'Packages that need no work item. Listed so the report can count them.',
      builtin: scan.packages.filter((pkg) => !pkg.dev && pkg.status === 'builtin').map((pkg) => pkg.name),
      not_needed: [...scan.packages.filter((pkg) => pkg.dev || pkg.status === 'not-needed').map((pkg) => pkg.name), ...folded],
      unreferenced,
      unreferenced_note: 'Runtime packages with no Rust equivalent on record that no application file imports. Check each (configuration-only drivers, Blade tags and non-namespaced classes are not detected); add a work item if it is used, otherwise leave it here.',
    },
  };
}
