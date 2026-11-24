import type { ComponentStory } from '../../story-types.js';

export const story: ComponentStory = {
  name: 'CtaBanner',
  slug: 'cta-banner',
  layer: 'sections',
  summary:
    'High-contrast call-to-action section banner adapting button contrast automatically across surface, primary, and dark tones.',
  status: 'stable',
  sourcePath: 'src/sections/CtaBanner/CtaBanner.astro',
  defaultProps: {
    eyebrow: 'Sample Client Launch',
    heading: 'Ready to launch your next client site on Astro?',
    description:
      'Start from our versioned component library, semantic token themes, and pluggable content adapters.',
    primaryAction: { label: 'Start New Project', href: '/about' },
    secondaryAction: { label: 'Read Documentation', href: '/tokens' },
    tone: 'surface',
    headingLevel: 'h2',
  },
  controls: [
    {
      name: 'eyebrow',
      label: 'Eyebrow',
      type: 'text',
      description: 'Short label above heading.',
    },
    {
      name: 'heading',
      label: 'Heading',
      type: 'text',
      description: 'Banner call-to-action title.',
    },
    {
      name: 'description',
      label: 'Description',
      type: 'text',
      description: 'Supporting call-to-action message.',
    },
    {
      name: 'tone',
      label: 'Surface Tone',
      type: 'select',
      options: ['surface', 'primary', 'dark'],
      description: 'Banner semantic background tone.',
    },
  ],
  variants: [
    {
      id: 'surface',
      label: 'Surface Tone (Default)',
      props: {
        eyebrow: 'Sample Client Launch',
        heading: 'Ready to launch your next client site on Astro?',
        description:
          'Start from our versioned component library, semantic token themes, and pluggable content adapters.',
        primaryAction: { label: 'Start New Project', href: '/about' },
        secondaryAction: { label: 'Read Documentation', href: '/tokens' },
        tone: 'surface',
        headingLevel: 'h2',
      },
    },
    {
      id: 'primary',
      label: 'Primary Brand Tone',
      props: {
        eyebrow: 'Sample Agency Offering',
        heading: 'Migrate from Elementor to zero-bloat static pages.',
        description: 'Preserve editorial flexibility while cutting runtime script weight.',
        primaryAction: { label: 'Schedule Audit', href: '/about' },
        secondaryAction: { label: 'See Case Studies', href: '/blog' },
        tone: 'primary',
        headingLevel: 'h2',
      },
    },
    {
      id: 'dark',
      label: 'High-Contrast Dark Tone',
      props: {
        heading: 'Inspect the component playground and token catalog.',
        description: 'Every token updates across themes without component edits.',
        primaryAction: { label: 'Explore Tokens', href: '/tokens' },
        tone: 'dark',
        headingLevel: 'h2',
      },
    },
  ],
  usageExamples: [
    {
      title: 'Primary CTA banner',
      code: `---\nimport { CtaBanner } from '@agency/components';\n---\n\n<CtaBanner\n  eyebrow="Project Starter"\n  heading="Launch in 10 minutes"\n  description="Install @agency/tokens, @agency/components, and @agency/content."\n  primaryAction={{ label: 'Get Started', href: '/about' }}\n  tone="primary"\n/>`,
    },
  ],
  expectedTabOrder: [
    {
      selector: '[data-story-preview] a[href]',
      role: 'link',
      description: 'Primary CTA link followed by optional Secondary CTA link.',
    },
  ],
  a11yNotes: [
    'Primary and dark tones automatically adapt button variants and override --color-focus-ring for WCAG AA focus visibility.',
  ],
  manualPropsDocs: [
    {
      name: 'primaryAction',
      type: '{ label: string; href: string }',
      required: true,
      defaultValue: '—',
      description: 'Primary action button label and URL.',
    },
    {
      name: 'secondaryAction',
      type: '{ label: string; href: string }',
      required: false,
      defaultValue: 'undefined',
      description: 'Optional secondary outline button.',
    },
  ],
};
