import {
  GetPostsOptionsSchema,
  PageSchema,
  PostSchema,
  ServiceSchema,
  type GetPostsOptions,
  type Page,
  type Post,
  type Service,
} from './schemas.js';
import { ContentAdapterError, formatZodIssues, type ContentAdapter } from './types.js';

/**
 * Injected entry shapes provided by the consumer's `src/lib/content.ts`.
 * Keeping this provider boundary ensures `@agency/content` never imports `astro:content`.
 */
export interface RawMarkdownEntry<TData = Record<string, unknown>> {
  id: string;
  slug?: string;
  data: TData;
  bodyHtml: string;
}

export interface MarkdownCollectionProvider {
  getPostsEntries(): Promise<RawMarkdownEntry[]>;
  getPagesEntries(): Promise<RawMarkdownEntry[]>;
  getServicesEntries(): Promise<RawMarkdownEntry[]>;
}

function normalizeSlug(entry: RawMarkdownEntry): string {
  const fromData = typeof entry.data?.slug === 'string' ? entry.data.slug : undefined;
  return (fromData ?? entry.slug ?? entry.id).replace(/\.(md|mdx|ya?ml)$/i, '');
}

function parseEntry<T>(
  schema: {
    safeParse: (
      input: unknown,
    ) =>
      | { success: true; data: T }
      | { success: false; error: { issues: Array<{ path: PropertyKey[]; message: string }> } };
  },
  collectionName: string,
  entry: RawMarkdownEntry,
): T {
  const candidate = {
    ...entry.data,
    id: entry.id,
    slug: normalizeSlug(entry),
    bodyHtml: entry.bodyHtml,
  };

  const result = schema.safeParse(candidate);
  if (!result.success) {
    throw new ContentAdapterError(
      `Invalid "${collectionName}" entry "${entry.id}": ${formatZodIssues(result.error.issues)}`,
      {
        code: 'VALIDATION_ERROR',
        source: 'markdown',
        details: result.error.issues,
      },
    );
  }
  return result.data;
}

export function createMarkdownAdapter(provider: MarkdownCollectionProvider): ContentAdapter {
  return {
    source: 'markdown',

    async getPosts(options?: GetPostsOptions): Promise<Post[]> {
      const parsedOptions = GetPostsOptionsSchema.parse(options ?? {});
      const rawEntries = await provider.getPostsEntries();
      let posts = rawEntries.map((entry) => parseEntry(PostSchema, 'posts', entry));

      if (!parsedOptions.includeDrafts) {
        posts = posts.filter((post) => !post.draft);
      }
      if (parsedOptions.tag) {
        const targetTag = parsedOptions.tag.toLowerCase();
        posts = posts.filter((post) => post.tags.some((t) => t.toLowerCase() === targetTag));
      }

      posts.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

      if (parsedOptions.limit !== undefined) {
        posts = posts.slice(0, parsedOptions.limit);
      }

      return posts;
    },

    async getPost(slug: string): Promise<Post | null> {
      const cleanSlug = slug.trim();
      if (!cleanSlug) return null;
      const posts = await this.getPosts({ includeDrafts: false });
      return posts.find((post) => post.slug === cleanSlug) ?? null;
    },

    async getPages(): Promise<Page[]> {
      const rawEntries = await provider.getPagesEntries();
      return rawEntries.map((entry) => parseEntry(PageSchema, 'pages', entry));
    },

    async getPage(slug: string): Promise<Page | null> {
      const cleanSlug = slug.trim();
      if (!cleanSlug) return null;
      const pages = await this.getPages();
      return pages.find((page) => page.slug === cleanSlug) ?? null;
    },

    async getServices(): Promise<Service[]> {
      const rawEntries = await provider.getServicesEntries();
      const services = rawEntries.map((entry) => parseEntry(ServiceSchema, 'services', entry));
      return services.sort((a, b) => a.order - b.order);
    },
  };
}
