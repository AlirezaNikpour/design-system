import type { ComponentStory } from '../../story-types.js';

export const story: ComponentStory = {
  name: 'MediaCard',
  slug: 'media-card',
  layer: 'blocks',
  summary:
    'Block composition pairing Card, responsive framed media with mandatory alt text, optional badge, and Button CTA.',
  status: 'stable',
  sourcePath: 'src/blocks/MediaCard/MediaCard.astro',
  defaultProps: {
    title: 'Sample Design System Case Study',
    description:
      'Reusable service or article preview card built strictly on UI Card, UI Button, and semantic design tokens.',
    imageSrc: '/sample-assets/sample-architecture.svg',
    imageAlt: 'Sample illustration showing layered design system blocks and tokens',
    imageWidth: 800,
    imageHeight: 450,
    badge: 'Sample Content',
    ctaLabel: 'Read Overview',
    ctaHref: '#sample-overview',
    aspectRatio: '16/9',
    headingLevel: 'h3',
    variant: 'raised',
  },
  controls: [
    {
      name: 'title',
      label: 'Title',
      type: 'text',
      description: 'Card heading text.',
    },
    {
      name: 'description',
      label: 'Description',
      type: 'text',
      description: 'Short summary paragraph.',
    },
    {
      name: 'badge',
      label: 'Badge',
      type: 'text',
      description: 'Optional status/category pill.',
    },
    {
      name: 'aspectRatio',
      label: 'Aspect Ratio',
      type: 'select',
      options: ['16/9', '4/3', '1/1'],
      description: 'Image container aspect ratio.',
    },
    {
      name: 'variant',
      label: 'Card Variant',
      type: 'select',
      options: ['raised', 'outlined'],
      description: 'Underlying Card surface treatment.',
    },
  ],
  variants: [
    {
      id: 'default',
      label: 'Default with CTA (16:9)',
      props: {
        title: 'Sample Design System Case Study',
        description:
          'Reusable service or article preview card built strictly on UI Card, UI Button, and semantic design tokens.',
        imageSrc: '/sample-assets/sample-architecture.svg',
        imageAlt: 'Sample illustration showing layered design system blocks and tokens',
        imageWidth: 800,
        imageHeight: 450,
        badge: 'Sample Content',
        ctaLabel: 'Read Overview',
        ctaHref: '#sample-overview',
        aspectRatio: '16/9',
        headingLevel: 'h3',
        variant: 'raised',
      },
    },
    {
      id: 'outlined-4-3',
      label: 'Outlined 4:3 without Badge',
      props: {
        title: 'Sample Token Architecture',
        description: 'Zero duplicated token rules across themes and client projects.',
        imageSrc: '/sample-assets/sample-tokens.svg',
        imageAlt: 'Sample token palette diagram with semantic color variables',
        imageWidth: 800,
        imageHeight: 600,
        ctaLabel: 'Explore Tokens',
        ctaHref: '/tokens',
        aspectRatio: '4/3',
        headingLevel: 'h3',
        variant: 'outlined',
      },
    },
  ],
  usageExamples: [
    {
      title: 'Blog or service media card',
      code: `---\nimport { MediaCard } from '@agency/components';\n---\n\n<MediaCard\n  title="Sample Service"\n  description="Static-first Astro delivery with accessible UI primitives."\n  imageSrc="/sample-assets/sample-architecture.svg"\n  imageAlt="Sample architecture illustration"\n  badge="Service"\n  ctaLabel="Learn more"\n  ctaHref="/services"\n/>`,
    },
  ],
  expectedTabOrder: [
    {
      selector: '[data-story-preview] a[href]',
      role: 'link',
      description: 'CTA action link inside footer receives keyboard focus.',
    },
  ],
  a11yNotes: [
    'Requires explicit `imageAlt` prop plus intrinsic `imageWidth` and `imageHeight` to prevent CLS.',
    'Badge uses high-contrast --color-info on --color-info-surface across all themes.',
  ],
};
