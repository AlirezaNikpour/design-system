/**
 * Removes `//` and `/* *\/` comments from JavaScript-like source while preserving
 * string and template literal contents (so URLs such as `'https://x'` survive).
 */
export function stripJsComments(source: string): string {
  let out = '';
  let i = 0;
  const n = source.length;
  let quote: string | null = null;

  while (i < n) {
    const ch = source[i] as string;
    const next = source[i + 1];

    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < n) {
        out += source[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < n && source[i] !== '\n') i += 1;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

export function stripCssComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Parses JSON that may contain comments and trailing commas (tsconfig style). */
export function parseJsonc(source: string): unknown {
  const withoutComments = stripJsComments(source);
  const withoutTrailingCommas = withoutComments.replace(/,(\s*[}\]])/g, '$1');
  try {
    return JSON.parse(withoutTrailingCommas);
  } catch {
    return null;
  }
}

export function countLines(content: string): number {
  if (content.length === 0) return 0;
  let lines = 1;
  for (let i = 0; i < content.length; i += 1) {
    if (content.charCodeAt(i) === 10) lines += 1;
  }
  return lines;
}

/** Converts a Markdown fragment to plain readable text. */
export function markdownToPlain(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\s)[*_]([^*_]+)[*_](?=\s|$|[.,;:])/g, '$1$2')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Strips YAML front matter from Markdown. */
export function stripFrontmatter(md: string): string {
  return md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

/** Returns the first H1 heading text from Markdown, if any. */
export function firstHeading(md: string): string | null {
  const match = stripFrontmatter(md).match(/^#\s+(.+?)\s*#*\s*$/m);
  return match?.[1] ? markdownToPlain(match[1]) : null;
}

/** Returns the first prose paragraph of a Markdown document as plain text. */
export function firstParagraph(md: string): string | null {
  const body = stripFrontmatter(md).replace(/```[\s\S]*?```/g, '');
  const blocks = body.split(/\r?\n\s*\r?\n/);
  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    if (/^(#|\||[-*+]\s|\d+\.\s|>|<|!\[|---)/.test(trimmed)) continue;
    const plain = markdownToPlain(trimmed);
    if (plain.length >= 12) return plain;
  }
  return null;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function listNames(items: readonly string[], max = 4): string {
  if (items.length === 0) return '';
  const shown = items.slice(0, max);
  const rest = items.length - shown.length;
  if (rest > 0) return `${shown.join(', ')} and ${rest} more`;
  if (shown.length === 1) return shown[0] as string;
  return `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}

/** Turns `src/components/sections/HeroBanner.astro` into `HeroBanner`. */
export function displayName(path: string): string {
  const base = path.split('/').pop() ?? path;
  const stem = base.replace(/\.[^.]+$/, '');
  if (stem === 'index') {
    const parts = path.split('/');
    return parts[parts.length - 2] ?? stem;
  }
  return stem;
}
