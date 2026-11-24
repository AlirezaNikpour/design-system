import { z } from 'zod';
import {
  mapWordPressGraphQLPost,
  mapWordPressRestPage,
  mapWordPressRestPost,
  mapWordPressRestService,
  type WordPressRestPage,
  type WordPressRestPost,
  type WordPressRestService,
} from './cms-mappers.js';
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

export type CmsProtocol = 'rest' | 'graphql';
export type CmsDialect = 'generic' | 'wordpress';

export interface CmsAdapterOptions {
  url: string;
  token?: string;
  protocol?: CmsProtocol;
  dialect?: CmsDialect;
  timeoutMs?: number;
  cacheTtlMs?: number;
  fetchImpl?: typeof fetch;
  endpoints?: {
    posts?: string;
    pages?: string;
    services?: string;
  };
}

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_CACHE_TTL_MS = 60_000;

const GraphQLPostsQuery = `
  query AgencyContentPosts {
    posts(first: 50) {
      nodes {
        id
        databaseId
        slug
        title
        excerpt
        content
        date
        modified
        status
        author { node { name description } }
        tags { nodes { name } }
        featuredImage { node { sourceUrl altText caption } }
      }
    }
  }
`;

const GraphQLPagesQuery = `
  query AgencyContentPages {
    pages(first: 50) {
      nodes {
        id
        slug
        title
        summary
        bodyHtml
        heroImage { src alt caption }
        sections { type eyebrow heading body ctaLabel ctaHref items { question answer } }
      }
    }
  }
`;

const GraphQLServicesQuery = `
  query AgencyContentServices {
    services(first: 50) {
      nodes {
        id
        slug
        title
        summary
        category
        deliverables
        startingTimeline
        order
        featuredImage { src alt caption }
      }
    }
  }
`;

export function createCmsAdapter(options: CmsAdapterOptions): ContentAdapter {
  const baseUrl = options.url?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new ContentAdapterError(
      'CMS adapter requires a non-empty `url` (check CMS_URL environment variable).',
      { code: 'CONFIG_ERROR', source: 'cms' },
    );
  }

  const protocol: CmsProtocol = options.protocol ?? 'rest';
  const dialect: CmsDialect = options.dialect ?? 'generic';
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchFn !== 'function') {
    throw new ContentAdapterError('No `fetch` implementation available for CMS adapter.', {
      code: 'CONFIG_ERROR',
      source: 'cms',
    });
  }

  // Build-time cache keyed by request signature so static pages share fetched CMS collections.
  const responseCache = new Map<string, { expiresAt: number; promise: Promise<unknown> }>();

  function getCached<T>(cacheKey: string, loader: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.promise as Promise<T>;
    }
    const promise = loader().catch((error) => {
      responseCache.delete(cacheKey);
      throw error;
    });
    responseCache.set(cacheKey, { expiresAt: now + cacheTtlMs, promise });
    return promise;
  }

  function buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    if (options.token && options.token.trim().length > 0) {
      headers.Authorization = `Bearer ${options.token.trim()}`;
    }
    return headers;
  }

  async function requestJson(url: string, init: RequestInit): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(url, {
        ...init,
        headers: {
          ...buildHeaders(),
          ...(init.headers as Record<string, string> | undefined),
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      throw new ContentAdapterError(
        isTimeout
          ? `CMS request timed out after ${timeoutMs}ms for ${url}`
          : `CMS network request failed for ${url}: ${error instanceof Error ? error.message : String(error)}`,
        {
          code: isTimeout ? 'TIMEOUT_ERROR' : 'NETWORK_ERROR',
          source: 'cms',
          cause: error,
        },
      );
    }

    if (!response.ok) {
      throw new ContentAdapterError(
        `CMS returned HTTP ${response.status} (${response.statusText}) for ${url}`,
        {
          code: 'HTTP_ERROR',
          source: 'cms',
          details: { status: response.status, url },
        },
      );
    }

    try {
      return await response.json();
    } catch (error) {
      throw new ContentAdapterError(`CMS returned malformed JSON from ${url}`, {
        code: 'VALIDATION_ERROR',
        source: 'cms',
        cause: error,
      });
    }
  }

  async function fetchRestCollection(resource: 'posts' | 'pages' | 'services'): Promise<unknown[]> {
    const pathSegment =
      options.endpoints?.[resource] ??
      (dialect === 'wordpress' ? `/${resource}?_embed=1&per_page=100` : `/${resource}`);
    const url = `${baseUrl}${pathSegment.startsWith('/') ? pathSegment : `/${pathSegment}`}`;

    return getCached(`rest:${url}`, async () => {
      const payload = await requestJson(url, { method: 'GET' });
      const items = Array.isArray(payload)
        ? payload
        : typeof payload === 'object' &&
            payload !== null &&
            Array.isArray((payload as { data?: unknown }).data)
          ? (payload as { data: unknown[] }).data
          : null;

      if (!items) {
        throw new ContentAdapterError(
          `Expected an array or { data: [] } payload from REST endpoint ${url}`,
          { code: 'VALIDATION_ERROR', source: 'cms', details: payload },
        );
      }
      return items;
    });
  }

  async function fetchGraphQLCollection(
    resource: 'posts' | 'pages' | 'services',
  ): Promise<unknown[]> {
    const query =
      resource === 'posts'
        ? GraphQLPostsQuery
        : resource === 'pages'
          ? GraphQLPagesQuery
          : GraphQLServicesQuery;

    return getCached(`graphql:${baseUrl}:${resource}`, async () => {
      const payload = await requestJson(baseUrl, {
        method: 'POST',
        body: JSON.stringify({ query }),
      });

      const envelope = z
        .object({
          data: z.record(z.string(), z.unknown()).optional(),
          errors: z.array(z.object({ message: z.string() })).optional(),
        })
        .safeParse(payload);

      if (!envelope.success) {
        throw new ContentAdapterError(`Malformed GraphQL response envelope from ${baseUrl}`, {
          code: 'VALIDATION_ERROR',
          source: 'cms',
          details: envelope.error.issues,
        });
      }

      if (envelope.data.errors && envelope.data.errors.length > 0) {
        throw new ContentAdapterError(
          `CMS GraphQL query failed: ${envelope.data.errors.map((e) => e.message).join('; ')}`,
          { code: 'GRAPHQL_ERROR', source: 'cms', details: envelope.data.errors },
        );
      }

      const rootField = envelope.data.data?.[resource];
      if (Array.isArray(rootField)) {
        return rootField;
      }
      if (
        typeof rootField === 'object' &&
        rootField !== null &&
        Array.isArray((rootField as { nodes?: unknown }).nodes)
      ) {
        return (rootField as { nodes: unknown[] }).nodes;
      }

      throw new ContentAdapterError(
        `Missing "${resource}" array or connection nodes in GraphQL response`,
        { code: 'VALIDATION_ERROR', source: 'cms', details: envelope.data },
      );
    });
  }

  function validateItems<T>(
    rawItems: unknown[],
    collectionName: 'posts' | 'pages' | 'services',
    schema: z.ZodType<T>,
    mapper?: (item: unknown) => Record<string, unknown>,
  ): T[] {
    return rawItems.map((raw, index) => {
      const normalized = mapper ? mapper(raw) : raw;
      const parsed = schema.safeParse(normalized);
      if (!parsed.success) {
        throw new ContentAdapterError(
          `Invalid CMS "${collectionName}" record at index ${index}: ${formatZodIssues(parsed.error.issues)}`,
          {
            code: 'VALIDATION_ERROR',
            source: 'cms',
            details: parsed.error.issues,
          },
        );
      }
      return parsed.data;
    });
  }

  async function loadResource(resource: 'posts' | 'pages' | 'services'): Promise<unknown[]> {
    return protocol === 'graphql'
      ? fetchGraphQLCollection(resource)
      : fetchRestCollection(resource);
  }

  return {
    source: 'cms',

    async getPosts(postOptions?: GetPostsOptions): Promise<Post[]> {
      const parsedOptions = GetPostsOptionsSchema.parse(postOptions ?? {});
      const rawItems = await loadResource('posts');

      const mapper =
        dialect === 'wordpress'
          ? protocol === 'graphql'
            ? mapWordPressGraphQLPost
            : (item: unknown) => mapWordPressRestPost(item as WordPressRestPost)
          : undefined;

      let posts = validateItems(rawItems, 'posts', PostSchema, mapper);

      if (!parsedOptions.includeDrafts) {
        posts = posts.filter((post) => !post.draft);
      }
      if (parsedOptions.tag) {
        const target = parsedOptions.tag.toLowerCase();
        posts = posts.filter((post) => post.tags.some((t) => t.toLowerCase() === target));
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
      const rawItems = await loadResource('pages');
      const mapper =
        dialect === 'wordpress' && protocol === 'rest'
          ? (item: unknown) => mapWordPressRestPage(item as WordPressRestPage)
          : undefined;
      return validateItems(rawItems, 'pages', PageSchema, mapper);
    },

    async getPage(slug: string): Promise<Page | null> {
      const cleanSlug = slug.trim();
      if (!cleanSlug) return null;
      const pages = await this.getPages();
      return pages.find((page) => page.slug === cleanSlug) ?? null;
    },

    async getServices(): Promise<Service[]> {
      const rawItems = await loadResource('services');
      const mapper =
        dialect === 'wordpress' && protocol === 'rest'
          ? (item: unknown) => mapWordPressRestService(item as WordPressRestService)
          : undefined;
      const services = validateItems(rawItems, 'services', ServiceSchema, mapper);
      return services.sort((a, b) => a.order - b.order);
    },
  };
}
