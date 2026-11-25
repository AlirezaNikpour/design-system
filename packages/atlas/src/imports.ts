import { stripCssComments, stripJsComments } from './text.ts';

export const SCRIPT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
]);

export const COMPONENT_EXTENSIONS = new Set(['.astro', '.vue', '.svelte']);
export const STYLE_EXTENSIONS = new Set(['.css', '.scss', '.sass', '.less', '.pcss']);
export const CONTENT_EXTENSIONS = new Set([
  '.md',
  '.mdx',
  '.markdoc',
  '.yaml',
  '.yml',
  '.json',
  '.toml',
]);
export const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.gif',
  '.svg',
  '.ico',
  '.bmp',
]);
export const FONT_EXTENSIONS = new Set(['.woff', '.woff2', '.ttf', '.otf', '.eot']);
export const MEDIA_EXTENSIONS = new Set(['.mp4', '.webm', '.mp3', '.wav', '.ogg', '.pdf']);

const STATIC_IMPORT_RE =
  /(?:^|[;\s}])(?:import|export)\s+(?:type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?['"]([^'"\n]+)['"]/g;
const DYNAMIC_IMPORT_RE = /\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g;
const REQUIRE_RE = /\brequire\(\s*['"]([^'"\n]+)['"]\s*\)/g;
const IMPORT_META_GLOB_RE = /import\.meta\.glob\(\s*['"]([^'"\n]+)['"]/g;
const CSS_IMPORT_RE = /@(?:import|use|forward)\s+(?:url\(\s*)?['"]([^'"]+)['"]\s*\)?/g;
const CSS_URL_RE = /url\(\s*['"]?([^'")\s]+)['"]?\s*\)/g;
const ASSET_PATH_RE =
  /['"\s(:]((?:\.\.?\/|\/|~\/|@\/)[^\s'"()]+?\.(?:png|jpe?g|webp|avif|gif|svg|mp4|webm|pdf))(?=['"\s),]|$)/gim;

function collect(re: RegExp, source: string, into: Set<string>): void {
  re.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    const spec = match[1];
    if (spec) into.add(spec);
  }
}

function extractScriptSpecifiers(code: string, into: Set<string>): void {
  const clean = stripJsComments(code);
  collect(STATIC_IMPORT_RE, clean, into);
  collect(DYNAMIC_IMPORT_RE, clean, into);
  collect(REQUIRE_RE, clean, into);
  collect(IMPORT_META_GLOB_RE, clean, into);
}

function extractStyleSpecifiers(css: string, into: Set<string>): void {
  const clean = stripCssComments(css);
  collect(CSS_IMPORT_RE, clean, into);
}

function extractBlocks(source: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const blocks: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    const attrs = match[1] ?? '';
    if (/\bsrc\s*=/.test(attrs)) {
      const src = attrs.match(/\bsrc\s*=\s*['"]([^'"]+)['"]/);
      if (src?.[1]) blocks.push(`import '${src[1]}';`);
      continue;
    }
    blocks.push(match[2] ?? '');
  }
  return blocks;
}

export interface ExtractedReferences {
  /** Module specifiers that represent code dependencies. */
  imports: string[];
  /** Asset paths referenced from content or styles (images, media). */
  assets: string[];
}

/** Extracts import specifiers and asset references from a file based on its extension. */
export function extractReferences(path: string, ext: string, content: string): ExtractedReferences {
  const imports = new Set<string>();
  const assets = new Set<string>();

  if (SCRIPT_EXTENSIONS.has(ext)) {
    extractScriptSpecifiers(content, imports);
  } else if (ext === '.astro') {
    const fm = content.match(/^\s*---\r?\n([\s\S]*?)\r?\n---/);
    if (fm?.[1]) extractScriptSpecifiers(fm[1], imports);
    for (const block of extractBlocks(content, 'script')) extractScriptSpecifiers(block, imports);
    for (const block of extractBlocks(content, 'style')) extractStyleSpecifiers(block, imports);
  } else if (ext === '.vue' || ext === '.svelte') {
    for (const block of extractBlocks(content, 'script')) extractScriptSpecifiers(block, imports);
    for (const block of extractBlocks(content, 'style')) extractStyleSpecifiers(block, imports);
  } else if (STYLE_EXTENSIONS.has(ext)) {
    extractStyleSpecifiers(content, imports);
    collect(CSS_URL_RE, stripCssComments(content), assets);
  } else if (ext === '.mdx') {
    const importLines = content
      .split(/\r?\n/)
      .filter((line) => /^\s*(import|export)\s/.test(line))
      .join('\n');
    extractScriptSpecifiers(importLines, imports);
    collect(ASSET_PATH_RE, content, assets);
  } else if (CONTENT_EXTENSIONS.has(ext)) {
    collect(ASSET_PATH_RE, content, assets);
  } else if (ext === '.html') {
    for (const block of extractBlocks(content, 'script')) extractScriptSpecifiers(block, imports);
  }

  for (const asset of [...assets]) {
    if (/^(?:https?:)?\/\//i.test(asset) || asset.startsWith('data:')) assets.delete(asset);
  }

  void path;
  return { imports: [...imports], assets: [...assets] };
}

const EXPORT_DECL_RE =
  /\bexport\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g;
const EXPORT_LIST_RE = /\bexport\s+(?:type\s+)?\{([^}]+)\}/g;

/** Extracts exported identifier names from script-like source. */
export function extractExports(ext: string, content: string): string[] {
  let source = content;
  if (ext === '.astro') {
    const fm = content.match(/^\s*---\r?\n([\s\S]*?)\r?\n---/);
    source = fm?.[1] ?? '';
  } else if (!SCRIPT_EXTENSIONS.has(ext)) {
    return [];
  }
  const clean = stripJsComments(source);
  const names = new Set<string>();
  EXPORT_DECL_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = EXPORT_DECL_RE.exec(clean)) !== null) {
    if (match[1]) names.add(match[1]);
  }
  EXPORT_LIST_RE.lastIndex = 0;
  while ((match = EXPORT_LIST_RE.exec(clean)) !== null) {
    for (const part of (match[1] ?? '').split(',')) {
      const name = part
        .trim()
        .split(/\s+as\s+/)
        .pop()
        ?.replace(/^type\s+/, '')
        .trim();
      if (name && /^[A-Za-z_$][\w$]*$/.test(name)) names.add(name);
    }
  }
  if (/\bexport\s+default\b/.test(clean)) names.add('default');
  return [...names].slice(0, 40);
}

/** Normalizes a bare specifier to its npm package name (`@scope/pkg/sub` -> `@scope/pkg`). */
export function packageNameOf(specifier: string): string {
  if (specifier.startsWith('node:')) return specifier;
  const parts = specifier.split('/');
  if (specifier.startsWith('@') && parts.length >= 2) return `${parts[0]}/${parts[1]}`;
  return parts[0] ?? specifier;
}
