import type { GetPostsOptions, Page, Post, Service } from './schemas.js';

export type ContentSourceKind = 'markdown' | 'cms';

export interface ContentAdapter {
  readonly source: ContentSourceKind;
  getPosts(options?: GetPostsOptions): Promise<Post[]>;
  getPost(slug: string): Promise<Post | null>;
  getPages(): Promise<Page[]>;
  getPage(slug: string): Promise<Page | null>;
  getServices(): Promise<Service[]>;
}

export class ContentAdapterError extends Error {
  readonly code:
    | 'CONFIG_ERROR'
    | 'NETWORK_ERROR'
    | 'TIMEOUT_ERROR'
    | 'HTTP_ERROR'
    | 'GRAPHQL_ERROR'
    | 'VALIDATION_ERROR';
  readonly source: ContentSourceKind;
  readonly details?: unknown;

  constructor(
    message: string,
    options: {
      code: ContentAdapterError['code'];
      source: ContentSourceKind;
      details?: unknown;
      cause?: unknown;
    },
  ) {
    super(message, { cause: options.cause });
    this.name = 'ContentAdapterError';
    this.code = options.code;
    this.source = options.source;
    this.details = options.details;
  }
}

export function formatZodIssues(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): string {
  return issues
    .map((issue) => {
      const pathStr = issue.path.length > 0 ? issue.path.map(String).join('.') : '(root)';
      return `${pathStr}: ${issue.message}`;
    })
    .join('; ');
}
