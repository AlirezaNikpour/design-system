import { z } from 'zod';

/**
 * WordPress REST API response shapes (with `_embed=1` or ACF/meta fields).
 * Supports agencies migrating existing WordPress/Elementor sites onto Astro.
 */
export interface WordPressRestMedia {
  source_url?: unknown;
  alt_text?: unknown;
  caption?: { rendered?: unknown };
  media_details?: { width?: unknown; height?: unknown };
}

export interface WordPressRestPost {
  id: unknown;
  slug?: unknown;
  date_gmt?: unknown;
  date?: unknown;
  modified_gmt?: unknown;
  title?: { rendered?: unknown };
  excerpt?: { rendered?: unknown };
  content?: { rendered?: unknown };
  status?: unknown;
  acf?: Record<string, unknown>;
  _embedded?: {
    author?: Array<{ name?: unknown; description?: unknown }>;
    'wp:featuredmedia'?: WordPressRestMedia[];
    'wp:term'?: Array<Array<{ name?: unknown; taxonomy?: unknown }>>;
  };
}

export interface WordPressRestPage {
  id: unknown;
  slug?: unknown;
  title?: { rendered?: unknown };
  excerpt?: { rendered?: unknown };
  content?: { rendered?: unknown };
  acf?: Record<string, unknown>;
  _embedded?: {
    'wp:featuredmedia'?: WordPressRestMedia[];
  };
}

export interface WordPressRestService {
  id: unknown;
  slug?: unknown;
  menu_order?: unknown;
  title?: { rendered?: unknown };
  excerpt?: { rendered?: unknown };
  acf?: Record<string, unknown>;
  _embedded?: {
    'wp:featuredmedia'?: WordPressRestMedia[];
  };
}

export const WordPressGraphQLPostSchema = z.object({
  databaseId: z.number().optional(),
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  excerpt: z.string().optional(),
  content: z.string(),
  date: z.string(),
  modified: z.string().optional(),
  status: z.string().optional(),
  author: z
    .object({
      node: z.object({
        name: z.string(),
        description: z.string().optional(),
      }),
    })
    .optional(),
  tags: z
    .object({
      nodes: z.array(z.object({ name: z.string() })),
    })
    .optional(),
  featuredImage: z
    .object({
      node: z.object({
        sourceUrl: z.string(),
        altText: z.string().optional(),
        caption: z.string().optional(),
      }),
    })
    .optional(),
});

export function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapWordPressRestPost(raw: WordPressRestPost): Record<string, unknown> {
  const media = raw._embedded?.['wp:featuredmedia']?.[0];
  const author = raw._embedded?.author?.[0];
  const termGroups = raw._embedded?.['wp:term'] ?? [];
  const tagTerms = termGroups
    .flat()
    .filter((term) => term?.taxonomy === 'post_tag' && typeof term.name === 'string')
    .map((term) => term.name as string);

  const featuredImage = media
    ? {
        src: media.source_url,
        alt: media.alt_text,
        caption:
          typeof media.caption?.rendered === 'string' && media.caption.rendered.trim()
            ? stripHtmlTags(media.caption.rendered)
            : undefined,
      }
    : raw.acf?.featuredImage;

  const rawExcerpt =
    typeof raw.excerpt?.rendered === 'string' ? stripHtmlTags(raw.excerpt.rendered) : '';

  return {
    id: String(raw.id ?? ''),
    slug: raw.slug,
    title: typeof raw.title?.rendered === 'string' ? stripHtmlTags(raw.title.rendered) : raw.title,
    excerpt: rawExcerpt,
    bodyHtml: typeof raw.content?.rendered === 'string' ? raw.content.rendered : '',
    publishedAt: raw.date_gmt ?? raw.date,
    updatedAt: raw.modified_gmt,
    author: {
      name: author?.name ?? raw.acf?.authorName ?? 'Agency Editorial Team',
      role:
        typeof author?.description === 'string' && author.description.trim()
          ? author.description
          : undefined,
    },
    tags: tagTerms,
    featuredImage,
    draft: raw.status === 'draft',
  };
}

export function mapWordPressRestPage(raw: WordPressRestPage): Record<string, unknown> {
  const media = raw._embedded?.['wp:featuredmedia']?.[0];
  const heroImage = media
    ? {
        src: media.source_url,
        alt: media.alt_text,
      }
    : undefined;

  return {
    id: String(raw.id ?? ''),
    slug: raw.slug,
    title: typeof raw.title?.rendered === 'string' ? stripHtmlTags(raw.title.rendered) : raw.title,
    summary:
      typeof raw.excerpt?.rendered === 'string'
        ? stripHtmlTags(raw.excerpt.rendered)
        : raw.acf?.summary,
    bodyHtml: typeof raw.content?.rendered === 'string' ? raw.content.rendered : '',
    heroImage,
    sections: Array.isArray(raw.acf?.sections) ? raw.acf.sections : [],
  };
}

export function mapWordPressRestService(raw: WordPressRestService): Record<string, unknown> {
  const media = raw._embedded?.['wp:featuredmedia']?.[0];
  const featuredImage = media
    ? {
        src: media.source_url,
        alt: media.alt_text,
      }
    : raw.acf?.featuredImage;

  return {
    id: String(raw.id ?? ''),
    slug: raw.slug,
    title: typeof raw.title?.rendered === 'string' ? stripHtmlTags(raw.title.rendered) : raw.title,
    summary:
      typeof raw.excerpt?.rendered === 'string'
        ? stripHtmlTags(raw.excerpt.rendered)
        : raw.acf?.summary,
    category: raw.acf?.category ?? 'General',
    deliverables: Array.isArray(raw.acf?.deliverables) ? raw.acf.deliverables : [],
    startingTimeline: raw.acf?.startingTimeline,
    featuredImage,
    order: typeof raw.menu_order === 'number' ? raw.menu_order : 0,
  };
}

export function mapWordPressGraphQLPost(raw: unknown): Record<string, unknown> {
  const parsed = WordPressGraphQLPostSchema.parse(raw);
  return {
    id: String(parsed.databaseId ?? parsed.id),
    slug: parsed.slug,
    title: parsed.title,
    excerpt: parsed.excerpt ? stripHtmlTags(parsed.excerpt) : '',
    bodyHtml: parsed.content,
    publishedAt: parsed.date,
    updatedAt: parsed.modified,
    author: {
      name: parsed.author?.node.name ?? 'Agency Editorial Team',
      role: parsed.author?.node.description,
    },
    tags: parsed.tags?.nodes.map((n) => n.name) ?? [],
    featuredImage: parsed.featuredImage
      ? {
          src: parsed.featuredImage.node.sourceUrl,
          alt: parsed.featuredImage.node.altText ?? '',
          caption: parsed.featuredImage.node.caption,
        }
      : undefined,
    draft: parsed.status?.toLowerCase() === 'draft',
  };
}
