import { dirname, relative, resolve, sep } from 'node:path';

/** The rules are written out in SPEC 9.7; change both together. */
const PACKAGES = {
  shared: ['shared'],
  frontend: ['frontend', 'shared'],
  backend: ['backend', 'shared'],
  scripts: ['scripts', 'backend', 'shared'],
};

/** Which other features each frontend feature may import. */
const FEATURES = {
  game: ['achievements', 'persistence', 'settings'],
  achievements: ['persistence', 'theme'],
  theme: ['settings'],
  persistence: [],
  settings: [],
  pwa: [],
  account: [],
  sync: ['account', 'achievements', 'persistence', 'settings'],
};

/** Frontend folders that anything may import, and that may import only each other. */
const SHARED_FOLDERS = ['api', 'components', 'constants', 'hooks', 'logic', 'types'];

const ROOT = resolve(import.meta.dirname, '..');
const REACT = /^(react($|-|\/)|@tanstack\/react-)/;

const segments = (path) => relative(ROOT, path).split(sep);

/** Where a file under `frontend/src` sits, or null when it is somewhere else. */
function area([pkg, src, top, name]) {
  if (pkg !== 'frontend' || src !== 'src') return null;
  if (top === 'features') return { layer: 'features', feature: name };
  return { layer: SHARED_FOLDERS.includes(top) ? 'shared' : top };
}

function folderProblem(from, to) {
  if (from.layer === 'shared' && to.layer !== 'shared') {
    return 'A shared folder must not import features, pages or the app.';
  }
  if (from.layer === 'features') {
    if (to.layer === 'shared') return null;
    if (to.layer !== 'features') return 'A feature must not import pages or the app.';
    if (to.feature !== from.feature && !FEATURES[from.feature]?.includes(to.feature)) {
      return `The ${from.feature} feature must not import the ${to.feature} feature.`;
    }
  }
  if (from.layer === 'pages' && !['pages', 'features', 'shared'].includes(to.layer)) {
    return 'A page must not import the app.';
  }
  return null;
}

/** Why `file` must not import `specifier`, or null when it may. */
function problem(file, specifier) {
  const from = segments(file);
  const allowed = PACKAGES[from[0]];
  if (!allowed) return null;
  if (from[0] === 'shared' && REACT.test(specifier)) return 'shared must not import React.';

  const target = specifier.startsWith('.') ? segments(resolve(dirname(file), specifier)) : null;
  const pkg = target ? target[0] : /^@sudoku\/([^/]+)/.exec(specifier)?.[1];
  if (pkg && pkg in PACKAGES && !allowed.includes(pkg)) {
    return `${from[0]} must not import ${pkg}.`;
  }

  // A test may render a whole screen, so the folder rules do not apply to it.
  if (!target || /\.test\.[a-z]+$/.test(file)) return null;
  const here = area(from);
  const there = area(target);
  return here && there ? folderProblem(here, there) : null;
}

export default {
  meta: { type: 'problem', schema: [], messages: { forbidden: '{{reason}} (SPEC 9.7)' } },
  create(context) {
    const check = (node) => {
      const source = node.source ?? node.argument?.literal;
      if (typeof source?.value !== 'string') return;
      const reason = problem(context.filename, source.value);
      if (reason) context.report({ node: source, messageId: 'forbidden', data: { reason } });
    };
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      TSImportType: check,
    };
  },
};
