import type { Page, Post, Service } from './schemas.js';
import type { ContentAdapter } from './types.js';

export interface PostCardViewModel {
  slug: string;
  title: string;
  excerpt: string;
  publishedDateIso: string;
  authorName: string;
  tags: string[];
  image: Post['featuredImage'];
  href: string;
}

export interface ServiceCardViewModel {
  slug: string;
  title: string;
  summary: string;
  category: string;
  deliverables: string[];
  startingTimeline?: string;
  image: Service['featuredImage'];
}

export interface PostDetailViewModel {
  slug: string;
  title: string;
  excerpt: string;
  bodyHtml: string;
  publishedDateIso: string;
  authorName: string;
  tags: string[];
  featuredImage: Post['featuredImage'];
}

export interface HomePageViewModel {
  pageTitle: string;
  summary: string;
  bodyHtml: string;
  services: ServiceCardViewModel[];
  featuredPosts: PostCardViewModel[];
  sections: Page['sections'];
}

/**
 * Pure presentation helpers shared by pages and adapter parity tests.
 * Changing content sources never alters these view models or the components consuming them.
 */
export function presentBlogListing(posts: readonly Post[]): PostCardViewModel[] {
  return posts.map((post) => ({
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    publishedDateIso: post.publishedAt,
    authorName: post.author.name,
    tags: [...post.tags],
    image: post.featuredImage,
    href: `/blog/${post.slug}`,
  }));
}

export function presentPostDetail(post: Post): PostDetailViewModel {
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    bodyHtml: post.bodyHtml,
    publishedDateIso: post.publishedAt,
    authorName: post.author.name,
    tags: [...post.tags],
    featuredImage: post.featuredImage,
  };
}

export function presentServices(services: readonly Service[]): ServiceCardViewModel[] {
  return services.map((service) => ({
    slug: service.slug,
    title: service.title,
    summary: service.summary,
    category: service.category,
    deliverables: [...service.deliverables],
    startingTimeline: service.startingTimeline,
    image: service.featuredImage,
  }));
}

export async function presentHomePage(adapter: ContentAdapter): Promise<HomePageViewModel> {
  const [homePage, services, posts] = await Promise.all([
    adapter.getPage('home'),
    adapter.getServices(),
    adapter.getPosts({ limit: 3 }),
  ]);

  if (!homePage) {
    throw new Error(`Required "home" page entry not found from "${adapter.source}" adapter.`);
  }

  return {
    pageTitle: homePage.title,
    summary: homePage.summary,
    bodyHtml: homePage.bodyHtml,
    services: presentServices(services),
    featuredPosts: presentBlogListing(posts),
    sections: homePage.sections,
  };
}
