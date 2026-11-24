import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Project, SyntaxKind } from 'ts-morph';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const COMPONENTS_SRC = path.resolve(APP_ROOT, '..', '..', 'packages', 'components', 'src');
const GENERATED_DIR = path.join(APP_ROOT, 'src', 'generated');

fs.mkdirSync(GENERATED_DIR, { recursive: true });

function extractFrontmatter(astroSource) {
  const match = astroSource.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match ? match[1] : '';
}

function extractDefaultAssignments(sourceFile) {
  const defaults = new Map();
  for (const decl of sourceFile.getVariableDeclarations()) {
    const init = decl.getInitializer();
    if (!init || init.getText() !== 'Astro.props') continue;
    const nameNode = decl.getNameNode();
    if (nameNode.getKind() !== SyntaxKind.ObjectBindingPattern) continue;

    for (const element of nameNode.getElements()) {
      const propName = element.getPropertyNameNode()?.getText() ?? element.getName();
      const initializer = element.getInitializer();
      if (initializer) {
        defaults.set(propName, initializer.getText());
      }
    }
  }
  return defaults;
}

const project = new Project({
  useInMemoryFileSystem: true,
  compilerOptions: { strict: true },
});

const propsBySlug = {};
const layers = ['ui', 'blocks', 'sections'];

for (const layer of layers) {
  const layerDir = path.join(COMPONENTS_SRC, layer);
  if (!fs.existsSync(layerDir)) continue;

  for (const entry of fs.readdirSync(layerDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const componentName = entry.name;
    const astroPath = path.join(layerDir, componentName, `${componentName}.astro`);
    if (!fs.existsSync(astroPath)) continue;

    const rawAstro = fs.readFileSync(astroPath, 'utf8');
    const frontmatter = extractFrontmatter(rawAstro);
    const sourceFile = project.createSourceFile(`${layer}-${componentName}.ts`, frontmatter, {
      overwrite: true,
    });

    const defaultMap = extractDefaultAssignments(sourceFile);
    const propsInterface = sourceFile.getInterface('Props');
    const propsTypeAlias = sourceFile.getTypeAlias('Props');

    const extracted = [];
    if (propsInterface) {
      for (const member of propsInterface.getProperties()) {
        const propName = member.getName();
        const typeText = member.getTypeNode()?.getText() ?? 'unknown';
        const docs = member
          .getJsDocs()
          .map((d) => d.getCommentText()?.trim() ?? '')
          .filter(Boolean)
          .join(' ');
        extracted.push({
          name: propName,
          type: typeText,
          required: !member.hasQuestionToken(),
          defaultValue: defaultMap.get(propName) ?? (member.hasQuestionToken() ? 'undefined' : '—'),
          description: docs || 'Extracted from TypeScript Props interface.',
          extractedBy: 'ts-morph',
        });
      }
    } else if (propsTypeAlias) {
      extracted.push({
        name: 'Props',
        type: propsTypeAlias.getTypeNode()?.getText() ?? 'unknown',
        required: true,
        defaultValue: '—',
        description: 'Complex Props type alias; refer to story manualPropsDocs if expanded.',
        extractedBy: 'ts-morph',
      });
    }

    const slug = componentName
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
      .toLowerCase();

    propsBySlug[slug] = {
      name: componentName,
      layer,
      props: extracted,
    };
  }
}

fs.writeFileSync(
  path.join(GENERATED_DIR, 'props-docs.json'),
  `${JSON.stringify(propsBySlug, null, 2)}\n`,
  'utf8',
);

// Initialize accessibility report placeholder only when no real Playwright/axe report exists yet
const a11yReportPath = path.join(GENERATED_DIR, 'accessibility-report.json');
if (!fs.existsSync(a11yReportPath)) {
  fs.writeFileSync(
    a11yReportPath,
    `${JSON.stringify(
      {
        status: 'not-run',
        generatedAt: null,
        note: 'Automated axe-core audit has not been run yet. Execute `pnpm test:a11y` to populate real results.',
        components: {},
        pages: {},
      },
      null,
      2,
    )}\n`,
    'utf8',
  );
}

console.log(
  `Generated AST props docs for ${Object.keys(propsBySlug).length} components -> apps/reference/src/generated/props-docs.json`,
);
