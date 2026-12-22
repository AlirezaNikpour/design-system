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

function stripLineComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*#.*$/gm, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function extractPhpSpecifiers(source: string, into: Set<string>): void {
  const clean = stripLineComments(source);
  const useRe = /^\s*use\s+(?:function\s+|const\s+)?([^;]+);/gm;
  let match: RegExpExecArray | null;
  while ((match = useRe.exec(clean)) !== null) {
    const clause = (match[1] ?? '').trim();
    const grouped = clause.match(/^(.+?)\{([^}]+)\}$/);
    if (grouped?.[1] && grouped[2]) {
      const prefix = grouped[1].trim().replace(/\\+$/, '');
      for (const part of grouped[2].split(',')) {
        const name = part
          .trim()
          .split(/\s+as\s+/i)[0]
          ?.trim();
        if (name) into.add(`${prefix}\\${name}`);
      }
      continue;
    }
    const name = clause.split(/\s+as\s+/i)[0]?.trim();
    if (name) into.add(name);
  }
  const requireRe =
    /(?:require|require_once|include|include_once)\s*(__DIR__\s*\.\s*)?['"]([^'"]+\.php)['"]/g;
  for (const required of clean.matchAll(requireRe)) {
    const spec = required[2];
    if (!spec) continue;
    if (required[1]) into.add(`./${spec.replace(/^\//, '')}`);
    else into.add(spec);
  }
}

function extractDartSpecifiers(source: string, into: Set<string>): void {
  collect(/^\s*(?:import|export|part)\s+['"]([^'"]+)['"]/gm, stripLineComments(source), into);
}

function pythonSpecifier(dots: string, moduleName: string, names: string): string | null {
  const rel = moduleName.replace(/\./g, '/');
  if (!dots) return rel || null;
  const prefix = dots.length === 1 ? './' : '../'.repeat(dots.length - 1);
  if (rel) return `${prefix}${rel}`;
  const first =
    names
      .split(',')[0]
      ?.trim()
      .split(/\s+as\s+/)[0]
      ?.trim() ?? '';
  return /^[A-Za-z_]\w*$/.test(first) ? `${prefix}${first}` : null;
}

function extractPythonSpecifiers(source: string, into: Set<string>): void {
  const clean = stripLineComments(source);
  const fromRe = /^\s*from\s+(\.*)([\w.]*)\s+import\s+([^\n#]+)/gm;
  let match: RegExpExecArray | null;
  while ((match = fromRe.exec(clean)) !== null) {
    const dots = match[1] ?? '';
    const moduleName = match[2] ?? '';
    const names = (match[3] ?? '').replace(/[()]/g, '');
    const base = pythonSpecifier(dots, moduleName, names);
    if (base) into.add(base);
    const rel = moduleName.replace(/\./g, '/');
    const prefix = dots ? (dots.length === 1 ? './' : '../'.repeat(dots.length - 1)) : '';
    const root = rel ? `${prefix}${rel}` : prefix;
    if (root) {
      for (const rawName of names.split(',')) {
        const name = rawName
          .trim()
          .split(/\s+as\s+/)[0]
          ?.trim();
        if (name && /^[A-Za-z_]\w*$/.test(name)) {
          into.add(root.endsWith('/') ? `${root}${name}` : `${root}/${name}`);
        }
      }
    }
  }
  collect(/^\s*import\s+([\w.]+)/gm, clean, into);
}

function extractGoSpecifiers(source: string, into: Set<string>): void {
  const clean = stripLineComments(source);
  const block = clean.match(/import\s+\(([^)]*)\)/);
  if (block?.[1]) {
    for (const match of block[1].matchAll(/"([^"]+)"/g)) {
      if (match[1]?.includes('/')) into.add(match[1]);
    }
  }
  for (const match of clean.matchAll(/import\s+(?:\w+\s+)?"([^"]+)"/g)) {
    if (match[1]?.includes('/')) into.add(match[1]);
  }
}

function extractRubySpecifiers(source: string, into: Set<string>): void {
  const clean = stripLineComments(source);
  for (const match of clean.matchAll(/require_relative\s+['"]([^'"]+)['"]/g)) {
    const spec = match[1];
    if (!spec) continue;
    into.add(spec.startsWith('.') ? spec : `./${spec}`);
  }
  for (const match of clean.matchAll(/require\s+['"]([^'"]+)['"]/g)) {
    if (match[1]?.includes('/')) into.add(match[1]);
  }
}

function extractRustSpecifiers(source: string, into: Set<string>): void {
  const clean = stripLineComments(source);
  for (const match of clean.matchAll(/^\s*mod\s+([A-Za-z_]\w*)\s*;/gm)) {
    if (match[1]) into.add(`./${match[1]}`);
  }
  for (const match of clean.matchAll(/^\s*use\s+crate::([A-Za-z0-9_:]+)/gm)) {
    const parts = (match[1] ?? '').split('::').filter(Boolean);
    while (parts.length > 0 && /^[A-Z]/.test(parts[parts.length - 1] ?? '')) parts.pop();
    if (parts.length > 0) into.add(`src/${parts.join('/')}`);
  }
}

function extractDottedTypeSpecifiers(source: string, into: Set<string>): void {
  const clean = stripLineComments(source);
  for (const match of clean.matchAll(/^\s*(?:import|using)\s+([A-Za-z_][\w.]*)\s*;/gm)) {
    const name = match[1];
    if (!name || !name.includes('.')) continue;
    const parts = name.split('.');
    if (/^[A-Z]/.test(parts[parts.length - 1] ?? '')) parts.pop();
    if (parts.length > 0) into.add(parts.join('/'));
  }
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
  } else if (ext === '.php') {
    extractPhpSpecifiers(content, imports);
  } else if (ext === '.dart') {
    extractDartSpecifiers(content, imports);
  } else if (ext === '.py') {
    extractPythonSpecifiers(content, imports);
  } else if (ext === '.go') {
    extractGoSpecifiers(content, imports);
  } else if (ext === '.rb') {
    extractRubySpecifiers(content, imports);
  } else if (ext === '.rs') {
    extractRustSpecifiers(content, imports);
  } else if (ext === '.java' || ext === '.kt' || ext === '.kts' || ext === '.cs') {
    extractDottedTypeSpecifiers(content, imports);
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

function normalizeHttpPath(raw: string): string | null {
  const clean = raw
    .trim()
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^wss?:\/\/[^/]+/i, '')
    // `${API_BASE}/users` calls the same path as `/users`
    .replace(/^\$\{[^}]+\}(?=\/)/, '')
    .split('?')[0]
    ?.split('#')[0]
    ?.replace(/\$\{[^}]+\}/g, ':param')
    .replace(/\{[^}]+\}/g, ':param')
    .replace(/\/+$/, '');
  if (!clean || !clean.startsWith('/')) return null;
  if (clean.length < 2 || /\.(?:png|jpe?g|svg|css|js|ico|woff2?|ttf|map)$/i.test(clean))
    return null;
  return clean;
}

const PY_ROUTE_RE =
  /@([\w.]+)\.(?:get|post|put|patch|delete|websocket|api_route|route)\(\s*['"]([^'"]*)['"]/g;
const PY_ROUTER_PREFIX_RE = /\b(\w+)\s*=\s*APIRouter\([^)]*?\bprefix\s*=\s*['"]([^'"]+)['"]/g;
const PY_MOUNT_PREFIX_RE = /\.include_router\([^)]*?\bprefix\s*=\s*['"]([^'"]+)['"]/g;
const JS_ROUTE_RE =
  /\b(?:app|router|server)\.(?:get|post|put|patch|delete|all|ws)\(\s*['"]([^'"]+)['"]/g;
const PHP_ROUTE_RE = /\bRoute::(?:get|post|put|patch|delete|any)\(\s*['"]([^'"]+)['"]/g;

/** Extracts HTTP/WebSocket route paths declared by a server file. */
export function extractHttpEndpoints(ext: string, content: string): string[] {
  const found = new Set<string>();
  if (ext === '.py') {
    const prefixes = new Map(
      [...content.matchAll(PY_ROUTER_PREFIX_RE)].map((m) => [m[1] ?? '', m[2] ?? '']),
    );
    for (const match of content.matchAll(PY_ROUTE_RE)) {
      const p = normalizeHttpPath(`${prefixes.get(match[1] ?? '') ?? ''}${match[2] ?? ''}`);
      if (p) found.add(p);
    }
    return [...found];
  }
  let re: RegExp | null = null;
  if (SCRIPT_EXTENSIONS.has(ext)) re = JS_ROUTE_RE;
  else if (ext === '.php') re = PHP_ROUTE_RE;
  if (!re) return [];
  re.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(content)) !== null) {
    const p = normalizeHttpPath(match[1] ?? '');
    if (p) found.add(p);
  }
  return [...found];
}

/** Prefixes a Python app adds when it mounts routers, e.g. `include_router(x, prefix="/api")`. */
export function extractMountPrefixes(ext: string, content: string): string[] {
  if (ext !== '.py') return [];
  return [...content.matchAll(PY_MOUNT_PREFIX_RE)]
    .map((m) => normalizeHttpPath(m[1] ?? ''))
    .filter((p) => p !== null);
}

/** True when a called path fits a declared route. Route parameters accept any one segment. */
export function matchesEndpoint(call: string, endpoint: string): boolean {
  const a = call.split('/');
  const b = endpoint.split('/');
  return a.length === b.length && b.every((part, i) => part === a[i] || part.startsWith(':'));
}

const CLIENT_HTTP_RE =
  /(?:\bfetch|\baxios(?:\.(?:get|post|put|patch|delete))?|\bEventSource|\bWebSocket|\bapi(?:Fetch|Get|Post|Request)?)\(\s*[`'"]([^`'"\n]+)[`'"]/g;

/** Extracts HTTP/WebSocket endpoint paths called by a client file. */
export function extractHttpCalls(ext: string, content: string): string[] {
  if (!SCRIPT_EXTENSIONS.has(ext) && !COMPONENT_EXTENSIONS.has(ext) && ext !== '.html') return [];
  const found = new Set<string>();
  CLIENT_HTTP_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CLIENT_HTTP_RE.exec(content)) !== null) {
    const p = normalizeHttpPath(match[1] ?? '');
    if (p) found.add(p);
  }
  return [...found];
}
