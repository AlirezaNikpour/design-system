import type { ComponentStory } from '../../story-types.js';

export const story: ComponentStory = {
  name: 'Card',
  slug: 'card',
  layer: 'ui',
  summary:
    'Composable surface container with semantic elevation, spacing, and optional header/footer slots.',
  status: 'stable',
  sourcePath: 'src/ui/Card/Card.astro',
  defaultProps: {
    variant: 'raised',
    padding: 'md',
    interactive: false,
    as: 'article',
  },
  defaultSlotHtml:
    '<h3 style="margin:0;font-family:var(--font-heading);font-size:var(--text-xl);">Sample Surface Card</h3><p style="margin:0;color:var(--color-text-muted);line-height:var(--leading-normal);">Demonstrates semantic surface, border, spacing, and elevation tokens.</p>',
  controls: [
    {
      name: 'variant',
      label: 'Surface Variant',
      type: 'select',
      options: ['raised', 'outlined', 'sunken'],
      description: 'Semantic surface background and base elevation.',
    },
    {
      name: 'padding',
      label: 'Padding',
      type: 'select',
      options: ['sm', 'md', 'lg'],
      description: 'Internal padding scale.',
    },
    {
      name: 'interactive',
      label: 'Interactive Hover',
      type: 'boolean',
      description: 'Enables hover elevation and stronger border feedback.',
    },
    {
      name: 'as',
      label: 'Element Tag',
      type: 'select',
      options: ['div', 'article', 'section'],
      description: 'Semantic HTML wrapper tag.',
    },
  ],
  variants: [
    {
      id: 'raised',
      label: 'Raised (Default)',
      props: { variant: 'raised', padding: 'md', interactive: false, as: 'article' },
    },
    {
      id: 'outlined',
      label: 'Outlined Interactive',
      props: { variant: 'outlined', padding: 'md', interactive: true, as: 'article' },
    },
    {
      id: 'sunken',
      label: 'Sunken Spacious',
      props: { variant: 'sunken', padding: 'lg', interactive: false, as: 'section' },
    },
  ],
  usageExamples: [
    {
      title: 'Standard raised card',
      code: `---\nimport { Card } from '@agency/components';\n---\n\n<Card variant="raised" padding="md">\n  <h3>Sample Feature</h3>\n  <p>Token-driven card content.</p>\n</Card>`,
    },
  ],
  expectedTabOrder: [],
  a11yNotes: [
    'Use `as="article"` or `as="section"` with an appropriate heading level for landmark/document clarity.',
    'Non-interactive container; place interactive controls such as links or buttons inside slots.',
  ],
};
