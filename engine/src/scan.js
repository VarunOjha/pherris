/**
 * The measured half of an assessment: what is in a Laravel PHP application.
 * Reads files only. Never runs the application and makes no network requests.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOTS = ['app', 'routes', 'database', 'config', 'resources', 'tests', 'bootstrap', 'lang'];
const SKIP_NAMES = new Set(['vendor', 'node_modules', 'storage', '.git', 'dist', 'build']);
const SKIP_PATHS = new Set(['bootstrap/cache', 'public']);
const FRONTEND = /\.(vue|jsx?|tsx?|svelte)$/;
const MAX_EXAMPLES = 5;

export class NotLaravelError extends Error {}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function walk(root, rel, out) {
  let entries;
  try {
    entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const child = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!SKIP_NAMES.has(entry.name) && !SKIP_PATHS.has(child)) walk(root, child, out);
    } else if (entry.isFile()) {
      out.add(child);
    }
  }
}

function psr4Roots(composer) {
  const roots = [];
  for (const section of ['autoload', 'autoload-dev']) {
    for (const dirs of Object.values(composer?.[section]?.['psr-4'] ?? {})) {
      for (const dir of [dirs].flat()) {
        const clean = typeof dir === 'string' ? path.posix.normalize(dir).replace(/\/+$/, '') : '';
        if (clean && clean !== '.' && !clean.startsWith('..') && !path.posix.isAbsolute(clean)) roots.push(clean);
      }
    }
  }
  return roots;
}

const lineCount = (text) => (text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0));

/** Which part of the application a file belongs to. Path first, then what the class extends. */
function classify(file, text) {
  if (file.endsWith('.blade.php')) return /(^|\/)livewire\//i.test(file) ? 'livewire' : 'views';
  if (/(^|\/)lang\//i.test(file)) return 'translations';
  if (FRONTEND.test(file)) return 'frontend';
  if (!file.endsWith('.php')) return null;
  // Folder names are matched at any depth, so modular applications (packages/Vendor/Module/src/...) classify too.
  if (/(^|\/)tests?\//i.test(file)) return 'tests';
  if (/(^|\/)database\/migrations\//i.test(file)) return 'migrations';
  if (/(^|\/)database\//i.test(file)) return 'seeders_factories';
  if (/(^|\/)config\//i.test(file) || file.startsWith('bootstrap/')) return 'config';
  if (/(^|\/)routes\//i.test(file) || /(^|\/|-)routes\.php$/i.test(file)) return 'routes';
  if (file.startsWith('resources/')) return null;
  const p = `/${file}`;
  const ext = /\bextends\s+\\?([\w\\]+)/.exec(text)?.[1].split('\\').pop() ?? '';
  if (/\/Livewire\//.test(p) || (ext === 'Component' && /\buse\s+Livewire\\/.test(text))) return 'livewire';
  if (['Model', 'Authenticatable', 'Pivot', 'MorphPivot'].includes(ext)) return 'models';
  if (ext === 'FormRequest' || /\/Http\/Requests\//.test(p)) return 'form_requests';
  if (['JsonResource', 'ResourceCollection'].includes(ext) || /\/Http\/Resources\//.test(p)) return 'api_resources';
  if (ext === 'Mailable' || /\/Mail\//.test(p)) return 'mail';
  if (ext === 'Notification' || /\/Notifications\//.test(p)) return 'notifications';
  if (/\/Middleware\//.test(p)) return 'middleware';
  if (/\/Controllers\//.test(p) || /Controller\.php$/.test(p)) return 'controllers';
  if (/\/Policies\//.test(p) || /Policy\.php$/.test(p)) return 'policies';
  if (/\/(Events|Listeners|Observers)\//.test(p)) return 'events_listeners';
  if (ext === 'Command' || /\/Console\//.test(p)) return 'commands';
  if (/\/Jobs\//.test(p) || /\bimplements\b[^{]*\bShouldQueue\b/.test(text)) return 'jobs';
  if (/\/Providers\//.test(p)) return 'providers';
  if (/\/Models\//.test(p) && /\bclass\s+\w+/.test(text)) return 'models';
  return 'services';
}

/** Parts of the inventory, grouped into the components a migration is planned in. */
export const COMPONENTS = {
  data: ['models', 'migrations', 'seeders_factories'],
  logic: ['services'],
  background: ['jobs', 'events_listeners', 'commands'],
  messages: ['mail', 'notifications'],
  http: ['routes', 'controllers', 'form_requests', 'api_resources', 'middleware', 'policies'],
  views: ['views'],
  livewire: ['livewire'],
  config: ['config', 'providers'],
  tests: ['tests'],
};

function packageNamespaces(lock) {
  const out = new Map();
  for (const section of ['packages', 'packages-dev']) {
    for (const pkg of lock?.[section] ?? []) {
      if (typeof pkg?.name !== 'string') continue;
      const prefixes = [...Object.keys(pkg.autoload?.['psr-4'] ?? {}), ...Object.keys(pkg.autoload?.['psr-0'] ?? {})]
        .map((prefix) => prefix.replace(/^\\+|\\+$/g, ''))
        .filter(Boolean);
      out.set(pkg.name.toLowerCase(), { version: String(pkg.version ?? '').replace(/^v(?=\d)/, ''), prefixes, requires: Object.keys(pkg.require ?? {}).map((name) => name.toLowerCase()) });
    }
  }
  return out;
}

const VENDOR_SKIP = new Set(['tests', 'test', 'Tests', 'docs', 'examples', 'vendor', 'node_modules', '.git', 'stubs']);

function vendorLines(root, name) {
  if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(name)) return null;
  const dir = path.join(root, 'vendor', name.toLowerCase());
  let lines = 0;
  const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!VENDOR_SKIP.has(entry.name)) visit(path.join(current, entry.name));
      } else if (entry.isFile() && entry.name.endsWith('.php')) {
        lines += lineCount(fs.readFileSync(path.join(current, entry.name), 'utf8'));
      }
    }
  };
  try {
    visit(dir);
  } catch {
    return null;
  }
  return lines || null;
}

const isPlatform = (name) => name === 'php' || name.startsWith('ext-') || name.startsWith('lib-') || !name.includes('/');

/**
 * Scan a Laravel PHP application.
 * @param {string} appPath
 * @param {{framework: object, packages: object}} knowledge
 * @returns {object} the scan
 * @throws {NotLaravelError} when the directory is not a Laravel PHP application
 */
export function scanApp(appPath, knowledge) {
  const root = path.resolve(appPath);
  const composer = readJson(path.join(root, 'composer.json'));
  if (!composer) throw new NotLaravelError(`No readable composer.json in ${root}. PHerris assesses Laravel PHP applications only.`);
  const laravel = composer.require?.['laravel/framework'];
  if (!laravel) {
    const lumen = composer.require?.['laravel/lumen-framework'] ? ' It uses Lumen, which PHerris does not assess.' : '';
    throw new NotLaravelError(`${composer.name ?? root} does not require laravel/framework, so it is not a Laravel PHP application.${lumen}`);
  }
  const lock = readJson(path.join(root, 'composer.lock'));

  const files = new Set();
  for (const dir of [...ROOTS, ...psr4Roots(composer)]) walk(root, dir, files);

  const inventory = {};
  const bump = (part, lines) => {
    inventory[part] ??= { files: 0, lines: 0 };
    inventory[part].files += 1;
    inventory[part].lines += lines;
  };
  const features = knowledge.framework.features.map((feature) => ({
    id: feature.id,
    title: feature.title,
    uses: 0,
    files: 0,
    examples: [],
    rules: feature.detect.map((rule) => ({ in: rule.in, re: new RegExp(rule.pattern) })),
  }));
  const namespaces = packageNamespaces(lock);
  // A wrapper package is used through the library it wraps: count that library's namespaces
  // for the wrapper when the application does not require the library itself.
  const direct = new Set([...Object.keys(composer.require ?? {}), ...Object.keys(composer['require-dev'] ?? {})].map((name) => name.toLowerCase()));
  const watched = new Map();
  for (const name of direct) {
    const info = namespaces.get(name);
    if (!info) continue;
    const wrapped = info.requires.filter((dep) => !direct.has(dep) && !/^(illuminate|laravel|symfony|psr|nesbot|thecodingmachine|guzzlehttp|monolog)\//.test(dep));
    watched.set(name, [...info.prefixes, ...wrapped.flatMap((dep) => namespaces.get(dep)?.prefixes ?? [])].filter((prefix) => !/\\Tests?$/.test(prefix) && !prefix.startsWith('Illuminate\\')));
  }
  const usage = new Map();
  let routes = 0;
  let unreadable = 0;

  for (const file of [...files].sort()) {
    let text;
    try {
      text = fs.readFileSync(path.join(root, file), 'utf8');
    } catch {
      unreadable += 1;
      continue;
    }
    const part = classify(file, text);
    if (!part) continue;
    const lines = lineCount(text);
    bump(part, lines);
    if (part === 'frontend' || part === 'translations') continue;
    const kind = file.endsWith('.blade.php') ? 'blade' : 'php';
    const rows = text.split('\n');
    if (part === 'routes') routes += (text.match(/(\bRoute::|\$router->|->)(get|post|put|patch|delete|any|match|resource|apiResource|view|redirect)\(\s*['"\[]/g) ?? []).length;
    for (const feature of features) {
      const rules = feature.rules.filter((rule) => rule.in === kind);
      if (rules.length === 0) continue;
      let hits = 0;
      rows.forEach((row, index) => {
        if (rules.some((rule) => rule.re.test(row))) {
          hits += 1;
          if (feature.examples.length < MAX_EXAMPLES && part !== 'tests') feature.examples.push(`${file}:${index + 1}`);
        }
      });
      if (hits) {
        feature.uses += hits;
        feature.files += 1;
      }
    }
    if (kind === 'php') {
      const imported = new Set();
      for (const match of text.matchAll(/^\s*use\s+\\?([\w\\]+)/gm)) imported.add(match[1]);
      const inTests = part === 'tests' || part === 'migrations' || part === 'seeders_factories';
      for (const [name, prefixes] of watched) {
        if (prefixes.some((prefix) => [...imported].some((ns) => ns === prefix || ns.startsWith(`${prefix}\\`)))) {
          const entry = usage.get(name) ?? { files: 0, test_files: 0, examples: [] };
          if (inTests) entry.test_files += 1;
          else {
            entry.files += 1;
            if (entry.examples.length < MAX_EXAMPLES) entry.examples.push(file);
          }
          usage.set(name, entry);
        }
      }
    }
  }

  const env = ['.env.example', '.env'].map((name) => {
    try {
      return fs.readFileSync(path.join(root, name), 'utf8');
    } catch {
      return '';
    }
  }).find(Boolean) ?? '';
  for (const feature of features) {
    for (const rule of feature.rules.filter((r) => r.in === 'env')) {
      if (new RegExp(rule.re.source, 'm').test(env)) {
        feature.uses = 1;
        feature.files = 1;
        feature.examples.push('.env.example');
      }
    }
  }

  // PHP the scan did not reach: outside the standard folders and the composer autoload roots.
  const everything = new Set();
  walk(root, '', everything);
  const unscanned = { files: 0, lines: 0, folders: {} };
  for (const file of everything) {
    if (files.has(file) || !file.endsWith('.php') || file.endsWith('.blade.php') || !file.includes('/')) continue;
    let lines = 0;
    try {
      lines = lineCount(fs.readFileSync(path.join(root, file), 'utf8'));
    } catch {
      continue;
    }
    unscanned.files += 1;
    unscanned.lines += lines;
    const top = file.split('/')[0];
    unscanned.folders[top] = (unscanned.folders[top] ?? 0) + lines;
  }

  const map = new Map(Object.entries(knowledge.packages.packages).map(([name, info]) => [name.toLowerCase(), info]));
  const packages = [];
  for (const [section, dev] of [['require', false], ['require-dev', true]]) {
    for (const [name, constraint] of Object.entries(composer[section] ?? {})) {
      if (isPlatform(name)) continue;
      const key = name.toLowerCase();
      const known = map.get(key);
      const used = usage.get(key) ?? { files: 0, test_files: 0, examples: [] };
      const status = known?.status ?? 'unknown';
      // A package listed under require-dev but imported by application code is a runtime package.
      const runtime = !dev || (used.files > 0 && status !== 'not-needed' && status !== 'builtin');
      packages.push({
        name,
        version: namespaces.get(key)?.version || String(constraint),
        dev: !runtime,
        ...(dev && runtime ? { listed_as_dev: true } : {}),
        status,
        rust: known?.rust ?? null,
        note: known?.note ?? '',
        ...(known?.scope ? { scope: known.scope } : {}),
        ...(known?.maturity ? { maturity: known.maturity } : {}),
        import_detection: (watched.get(key)?.length ?? 0) > 0,
        files_using: used.files,
        test_files_using: used.test_files,
        examples: used.examples,
        lines: (['rewrite', 'unknown'].includes(status) || known?.maturity === 'early') && runtime ? vendorLines(root, name) : null,
      });
    }
  }
  packages.sort((a, b) => Number(a.dev) - Number(b.dev) || a.name.localeCompare(b.name));

  const components = Object.entries(COMPONENTS).map(([id, parts]) => ({
    id,
    files: parts.reduce((sum, part) => sum + (inventory[part]?.files ?? 0), 0),
    lines: parts.reduce((sum, part) => sum + (inventory[part]?.lines ?? 0), 0),
    parts: Object.fromEntries(parts.filter((part) => inventory[part]).map((part) => [part, inventory[part]])),
  }));

  return {
    schema: 2,
    generated_at: new Date().toISOString(),
    app: {
      name: typeof composer.name === 'string' ? composer.name : path.basename(root),
      path: root,
      laravel,
      php: composer.require?.php ?? null,
      php_extensions: Object.keys(composer.require ?? {}).filter((name) => name.startsWith('ext-')),
    },
    knowledge: { laravel_rust: knowledge.framework.checked_version, checked_on: knowledge.framework.checked_on },
    totals: {
      php_lines: components.reduce((sum, component) => sum + component.lines, 0),
      php_files: components.reduce((sum, component) => sum + component.files, 0),
      routes,
      translation_files: inventory.translations?.files ?? 0,
      translation_lines: inventory.translations?.lines ?? 0,
      frontend_files: inventory.frontend?.files ?? 0,
      vendor_installed: fs.existsSync(path.join(root, 'vendor')),
      unreadable_files: unreadable,
      unscanned_php_files: unscanned.files,
      unscanned_php_lines: unscanned.lines,
      unscanned_folders: Object.fromEntries(Object.entries(unscanned.folders).sort((a, b) => b[1] - a[1]).slice(0, 6)),
    },
    components,
    features: features.filter((feature) => feature.uses > 0).map(({ rules, ...rest }) => rest),
    packages,
  };
}
