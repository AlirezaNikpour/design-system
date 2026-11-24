import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const DIST_TOKENS = path.join(PKG_ROOT, 'dist', 'tokens');
const GENERATED_DIR = path.join(PKG_ROOT, 'src', 'generated');
const THEMES_DIR = path.join(PKG_ROOT, 'src', 'themes');

const { PRIMITIVE_TOKENS, PRIMITIVE_BY_VAR } = await import(
  pathToFileURL(path.join(DIST_TOKENS, 'primitives.js')).href
);
const { SEMANTIC_TOKEN_SCHEMA, BASE_SEMANTIC_TOKENS } = await import(
  pathToFileURL(path.join(DIST_TOKENS, 'semantic.js')).href
);
const { THEME_DEFINITIONS } = await import(pathToFileURL(path.join(DIST_TOKENS, 'themes.js')).href);

fs.mkdirSync(GENERATED_DIR, { recursive: true });
fs.mkdirSync(THEMES_DIR, { recursive: true });

const BANNER = '/* AUTO-GENERATED FILE — DO NOT EDIT. Source: src/tokens/*.ts */\n';

function resolvePrimitiveValue(ref) {
  if (!ref.startsWith('var(')) return ref;
  const varName = ref.slice(4, -1).trim();
  const primitive = PRIMITIVE_BY_VAR.get(varName);
  if (!primitive) {
    throw new Error(`Unknown primitive reference "${varName}" in semantic token map.`);
  }
  return primitive.value;
}

// 1. Emit primitives.css
const primitiveLines = [
  BANNER,
  ':root {',
  ...PRIMITIVE_TOKENS.map((token) => `  ${token.cssVar}: ${token.value};`),
  '}',
  '',
];
fs.writeFileSync(path.join(GENERATED_DIR, 'primitives.css'), primitiveLines.join('\n'), 'utf8');

// 2. Emit semantic.css (base default semantic mapping)
const semanticLines = [
  BANNER,
  ':root {',
  '  color-scheme: light;',
  ...SEMANTIC_TOKEN_SCHEMA.map((meta) => `  ${meta.cssVar}: ${BASE_SEMANTIC_TOKENS[meta.cssVar]};`),
  '}',
  '',
];
fs.writeFileSync(path.join(GENERATED_DIR, 'semantic.css'), semanticLines.join('\n'), 'utf8');

// 3. Emit combined tokens.css (primitives + base semantic tokens)
const combinedLines = [BANNER, '@import "./primitives.css";', '@import "./semantic.css";', ''];
fs.writeFileSync(path.join(GENERATED_DIR, 'tokens.css'), combinedLines.join('\n'), 'utf8');

// 4. Emit per-theme CSS files in src/themes/*.css
for (const theme of THEME_DEFINITIONS) {
  const selector =
    theme.id === 'default'
      ? `:root,\n:root[data-theme="${theme.id}"],\n[data-theme="${theme.id}"]`
      : `:root[data-theme="${theme.id}"],\n[data-theme="${theme.id}"]`;

  const lines = [
    BANNER,
    `/* Theme: ${theme.label} — ${theme.description} */`,
    `${selector} {`,
    `  color-scheme: ${theme.colorScheme};`,
    ...SEMANTIC_TOKEN_SCHEMA.map((meta) => {
      const val = theme.tokens[meta.cssVar];
      if (!val) {
        throw new Error(`Theme "${theme.id}" is missing semantic token "${meta.cssVar}".`);
      }
      resolvePrimitiveValue(val);
      return `  ${meta.cssVar}: ${val};`;
    }),
    '}',
    '',
  ];
  fs.writeFileSync(path.join(THEMES_DIR, `${theme.id}.css`), lines.join('\n'), 'utf8');
}

// 5. Emit machine-readable token catalog JSON for the Reference site & tooling
const catalog = {
  generatedAt: 'canonical-source',
  primitives: PRIMITIVE_TOKENS.map((token) => ({
    name: token.name,
    cssVar: token.cssVar,
    value: token.value,
    category: token.category,
    description: token.description,
  })),
  semantic: SEMANTIC_TOKEN_SCHEMA.map((meta) => ({
    cssVar: meta.cssVar,
    category: meta.category,
    description: meta.description,
    defaultReference: BASE_SEMANTIC_TOKENS[meta.cssVar],
    defaultResolvedValue: resolvePrimitiveValue(BASE_SEMANTIC_TOKENS[meta.cssVar]),
  })),
  themes: THEME_DEFINITIONS.map((theme) => ({
    id: theme.id,
    label: theme.label,
    description: theme.description,
    colorScheme: theme.colorScheme,
    tokens: Object.fromEntries(
      SEMANTIC_TOKEN_SCHEMA.map((meta) => [
        meta.cssVar,
        {
          reference: theme.tokens[meta.cssVar],
          resolvedValue: resolvePrimitiveValue(theme.tokens[meta.cssVar]),
        },
      ]),
    ),
  })),
};

fs.writeFileSync(
  path.join(GENERATED_DIR, 'tokens-catalog.json'),
  `${JSON.stringify(catalog, null, 2)}\n`,
  'utf8',
);

// 6. Emit typed JS/TS helper module exporting inline CSS strings for sandboxed iframe previews
const primitivesCss = fs.readFileSync(path.join(GENERATED_DIR, 'primitives.css'), 'utf8');
const semanticCss = fs.readFileSync(path.join(GENERATED_DIR, 'semantic.css'), 'utf8');
const themeCssById = Object.fromEntries(
  THEME_DEFINITIONS.map((theme) => [
    theme.id,
    fs.readFileSync(path.join(THEMES_DIR, `${theme.id}.css`), 'utf8'),
  ]),
);

const generatedTs = `${BANNER}import type { ThemeId } from '../tokens/themes.js';

export const PRIMITIVES_CSS: string = ${JSON.stringify(primitivesCss)};
export const SEMANTIC_CSS: string = ${JSON.stringify(semanticCss)};
export const THEME_CSS_BY_ID: Record<ThemeId, string> = ${JSON.stringify(themeCssById, null, 2)};
`;
fs.writeFileSync(path.join(GENERATED_DIR, 'css-strings.ts'), generatedTs, 'utf8');

console.log(
  `Built @agency/tokens: ${PRIMITIVE_TOKENS.length} primitives, ${SEMANTIC_TOKEN_SCHEMA.length} semantic tokens, ${THEME_DEFINITIONS.length} themes.`,
);
