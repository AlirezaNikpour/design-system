import { z } from 'zod';
import { createCmsAdapter, type CmsDialect, type CmsProtocol } from './cms-adapter.js';
import { createMarkdownAdapter, type MarkdownCollectionProvider } from './markdown-adapter.js';
import { ContentAdapterError, type ContentAdapter } from './types.js';

export const SiteContentConfigSchema = z.object({
  source: z.enum(['markdown', 'cms']),
  cms: z
    .object({
      url: z.string().optional(),
      token: z.string().optional(),
      protocol: z.enum(['rest', 'graphql']).default('rest'),
      dialect: z.enum(['generic', 'wordpress']).default('generic'),
      timeoutMs: z.number().int().positive().default(8000),
      cacheTtlMs: z.number().int().nonnegative().default(60_000),
    })
    .optional(),
});

export interface SiteContentConfig {
  source: 'markdown' | 'cms';
  cms?: {
    url?: string;
    token?: string;
    protocol?: CmsProtocol;
    dialect?: CmsDialect;
    timeoutMs?: number;
    cacheTtlMs?: number;
  };
}

/**
 * Resolves the active `ContentAdapter` from project configuration.
 * Consumers call this inside `src/lib/content.ts` while keeping pages and components adapter-agnostic.
 */
export function resolveContentAdapter(
  config: SiteContentConfig,
  markdownProvider?: MarkdownCollectionProvider,
  fetchImpl?: typeof fetch,
): ContentAdapter {
  const parsed = SiteContentConfigSchema.safeParse(config);
  if (!parsed.success) {
    throw new ContentAdapterError('Invalid site content configuration.', {
      code: 'CONFIG_ERROR',
      source: config.source ?? 'markdown',
      details: parsed.error.issues,
    });
  }

  if (parsed.data.source === 'markdown') {
    if (!markdownProvider) {
      throw new ContentAdapterError(
        'Markdown content source requires an injected MarkdownCollectionProvider.',
        { code: 'CONFIG_ERROR', source: 'markdown' },
      );
    }
    return createMarkdownAdapter(markdownProvider);
  }

  if (!parsed.data.cms?.url) {
    throw new ContentAdapterError(
      'CMS content source selected, but `content.cms.url` (CMS_URL) is missing.',
      { code: 'CONFIG_ERROR', source: 'cms' },
    );
  }

  return createCmsAdapter({
    url: parsed.data.cms.url,
    token: parsed.data.cms.token,
    protocol: parsed.data.cms.protocol,
    dialect: parsed.data.cms.dialect,
    timeoutMs: parsed.data.cms.timeoutMs,
    cacheTtlMs: parsed.data.cms.cacheTtlMs,
    fetchImpl,
  });
}
