import type { ComponentStory } from '../../story-types.js';

export const story: ComponentStory = {
  name: 'Hero',
  slug: 'hero',
  layer: 'sections',
  summary:
    'Responsive page hero section combining eyebrow, fluid clamp() heading, lead copy, primary/secondary Buttons, and optional GSAP entrance.',
  status: 'stable',
  sourcePath: 'src/sections/Hero/Hero.astro',
  defaultProps: {
    eyebrow: 'Sample Agency Platform',
    heading: 'Ship consistent client websites without rebuilding UI.',
    lead: 'A token-driven Astro design system engineered for fast static delivery, accessible defaults, and clean content portability.',
    primaryCta: { label: 'Explore Components', href: '#components', variant: 'primary' },
    secondaryCta: { label: 'View Themes', href: '/tokens', variant: 'outline' },
    image: {
      src: '/sample-assets/sample-architecture.svg',
      alt: 'Sample diagram of tokens, UI components, and Astro page sections',
      width: 800,
      height: 500,
    },
    align: 'left',
    headingLevel: 'h1',
    animate: false,
  },
  controls: [
    {
      name: 'eyebrow',
      label: 'Eyebrow',
      type: 'text',
      description: 'Short category label above the headline.',
    },
    {
      name: 'heading',
      label: 'Heading',
      type: 'text',
      description: 'Main hero display title.',
    },
    {
      name: 'lead',
      label: 'Lead Paragraph',
      type: 'text',
      description: 'Introductory value proposition copy.',
    },
    {
      name: 'align',
      label: 'Alignment (no image)',
      type: 'select',
      options: ['left', 'center'],
      description: 'Horizontal alignment when rendered without a media visual.',
    },
    {
      name: 'animate',
      label: 'Opt-in GSAP Entrance',
      type: 'boolean',
      description: 'Lazily runs scoped GSAP stagger when reduced-motion is off.',
    },
  ],
  variants: [
    {
      id: 'split-media',
      label: 'Split with Sample Media (Default)',
      props: {
        eyebrow: 'Sample Agency Platform',
        heading: 'Ship consistent client websites without rebuilding UI.',
        lead: 'A token-driven Astro design system engineered for fast static delivery, accessible defaults, and clean content portability.',
        primaryCta: { label: 'Explore Components', href: '#components', variant: 'primary' },
        secondaryCta: { label: 'View Themes', href: '/tokens', variant: 'outline' },
        image: {
          src: '/sample-assets/sample-architecture.svg',
          alt: 'Sample diagram of tokens, UI components, and Astro page sections',
          width: 800,
          height: 500,
        },
        align: 'left',
        headingLevel: 'h2',
        animate: false,
      },
    },
    {
      id: 'centered-text',
      label: 'Centered Text Only',
      props: {
        eyebrow: 'Sample Theme Showcase',
        heading: 'Switch visual identities through one semantic theme stylesheet.',
        lead: 'No component rewrite required across light, dark, editorial, and technical client themes.',
        primaryCta: { label: 'Browse Token Explorer', href: '/tokens', variant: 'primary' },
        align: 'center',
        headingLevel: 'h2',
        animate: false,
      },
    },
  ],
  usageExamples: [
    {
      title: 'Split homepage hero',
      code: `---\nimport { Hero } from '@agency/components';\n---\n\n<Hero\n  eyebrow="Sample Client Project"\n  heading="Modern Static Delivery on Astro"\n  lead="Fast, accessible pages powered by centralized design tokens."\n  primaryCta={{ label: 'Get Started', href: '/about' }}\n  image={{ src: '/sample-assets/sample-architecture.svg', alt: 'Sample architecture diagram' }}\n/>`,
    },
  ],
  expectedTabOrder: [
    {
      selector: '[data-story-preview] a[href]',
      role: 'link',
      description: 'Primary CTA followed by Secondary CTA in natural DOM reading order.',
    },
  ],
  a11yNotes: [
    'Defaults to `h1`; use `headingLevel="h2"` when embedded inside a page that already has an `h1`.',
    'GSAP entrance respects `prefers-reduced-motion: reduce` and leaves elements visible by default.',
  ],
  manualPropsDocs: [
    {
      name: 'primaryCta',
      type: '{ label: string; href: string; variant?: "primary" | "secondary" | "outline" }',
      required: false,
      defaultValue: 'undefined',
      description: 'Primary button action configuration.',
    },
    {
      name: 'secondaryCta',
      type: '{ label: string; href: string; variant?: "primary" | "secondary" | "outline" }',
      required: false,
      defaultValue: 'undefined',
      description: 'Optional secondary button action configuration.',
    },
    {
      name: 'image',
      type: '{ src: string; alt: string; width?: number; height?: number }',
      required: false,
      defaultValue: 'undefined',
      description: 'Optional eager-loaded hero illustration with required alt text.',
    },
  ],
};
