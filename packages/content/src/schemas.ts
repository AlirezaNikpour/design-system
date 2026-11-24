import { z } from 'zod';

/**
 * Accepts either a static/CMS URL string or an Astro `ImageMetadata` object
 * returned by Astro's `image()` schema helper.
 */
const PlainImageMetadataSchema = z.object({
  src: z.string().trim().min(1, { error: 'Image src must not be empty.' }),
  width: z.number().positive(),
  height: z.number().positive(),
  format: z.string().optional(),
});

/**
 * Accepts plain Astro `ImageMetadata` objects as well as callable Astro 7
 * SVG component functions (`createSvgComponent`) with attached metadata.
 */
export const ImageMetadataLikeSchema = z.preprocess((value) => {
  if (typeof value === 'function' && value !== null) {
    const record = value as unknown as Record<string, unknown>;
    return {
      src: record.src,
      width: record.width,
      height: record.height,
      format: record.format,
    };
  }
  return value;
}, PlainImageMetadataSchema);

export const ImageSourceSchema = z.union([
  z.string().trim().min(1, { error: 'Image source URL or path is required.' }),
  ImageMetadataLikeSchema,
]);

export type ImageSource = z.infer<typeof ImageSourceSchema>;

export const MediaAssetSchema = z.object({
  src: ImageSourceSchema,
  alt: z
    .string()
    .trim()
    .min(1, { error: 'Accessible image alt text is required and cannot be blank.' }),
  caption: z.string().trim().optional(),
});

export type MediaAsset = z.infer<typeof MediaAssetSchema>;

export const AuthorSchema = z.object({
  name: z.string().trim().min(1, { error: 'Author name is required.' }),
  role: z.string().trim().optional(),
});

export type Author = z.infer<typeof AuthorSchema>;

export const SeoMetaSchema = z.object({
  title: z.string().trim().min(1).optional(),
  description: z.string().trim().min(1).optional(),
  noIndex: z.boolean().default(false),
});

export type SeoMeta = z.infer<typeof SeoMetaSchema>;

const IsoDateSchema = z.union([z.date(), z.string().trim().min(1)]).transform((value, ctx) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    ctx.addIssue({
      code: 'custom',
      message: `Invalid date value "${String(value)}".`,
    });
    return z.NEVER;
  }
  return date.toISOString();
});

export const PostSchema = z.object({
  id: z.string().trim().min(1),
  slug: z.string().trim().min(1, { error: 'Post slug is required.' }),
  title: z.string().trim().min(1, { error: 'Post title is required.' }),
  excerpt: z.string().trim().min(1, { error: 'Post excerpt is required.' }),
  bodyHtml: z.string().min(1, { error: 'Post body content is required.' }),
  publishedAt: IsoDateSchema,
  updatedAt: IsoDateSchema.optional(),
  author: AuthorSchema,
  tags: z.array(z.string().trim().min(1)).default([]),
  featuredImage: MediaAssetSchema,
  draft: z.boolean().default(false),
  seo: SeoMetaSchema.optional(),
});

export type Post = z.infer<typeof PostSchema>;

export const PageSectionBlockSchema = z.object({
  type: z.enum(['hero', 'faq', 'cta']),
  eyebrow: z.string().optional(),
  heading: z.string().min(1),
  body: z.string().optional(),
  ctaLabel: z.string().optional(),
  ctaHref: z.string().optional(),
  items: z
    .array(
      z.object({
        question: z.string().min(1),
        answer: z.string().min(1),
      }),
    )
    .optional(),
});

export type PageSectionBlock = z.infer<typeof PageSectionBlockSchema>;

export const PageSchema = z.object({
  id: z.string().trim().min(1),
  slug: z.string().trim().min(1, { error: 'Page slug is required.' }),
  title: z.string().trim().min(1, { error: 'Page title is required.' }),
  summary: z.string().trim().min(1, { error: 'Page summary is required.' }),
  bodyHtml: z.string().min(1),
  heroImage: MediaAssetSchema.optional(),
  sections: z.array(PageSectionBlockSchema).default([]),
  seo: SeoMetaSchema.optional(),
});

export type Page = z.infer<typeof PageSchema>;

export const ServiceSchema = z.object({
  id: z.string().trim().min(1),
  slug: z.string().trim().min(1, { error: 'Service slug is required.' }),
  title: z.string().trim().min(1, { error: 'Service title is required.' }),
  summary: z.string().trim().min(1, { error: 'Service summary is required.' }),
  category: z.string().trim().min(1).default('General'),
  deliverables: z.array(z.string().trim().min(1)).default([]),
  startingTimeline: z.string().trim().optional(),
  featuredImage: MediaAssetSchema,
  order: z.number().int().nonnegative().default(0),
});

export type Service = z.infer<typeof ServiceSchema>;

export const GetPostsOptionsSchema = z
  .object({
    limit: z.number().int().positive().optional(),
    tag: z.string().trim().min(1).optional(),
    includeDrafts: z.boolean().default(false),
  })
  .default({ includeDrafts: false });

export type GetPostsOptions = z.input<typeof GetPostsOptionsSchema>;
