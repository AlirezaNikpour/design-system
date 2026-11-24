import type { ComponentStory } from '../../story-types.js';

export const story: ComponentStory = {
  name: 'Button',
  slug: 'button',
  layer: 'ui',
  summary:
    'Accessible interactive trigger that renders a native <button> or <a> based on the presence of `href`.',
  status: 'stable',
  sourcePath: 'src/ui/Button/Button.astro',
  defaultProps: {
    variant: 'primary',
    size: 'md',
    type: 'button',
    disabled: false,
    fullWidth: false,
  },
  defaultSlotHtml: 'Get Started',
  controls: [
    {
      name: 'variant',
      label: 'Variant',
      type: 'select',
      options: ['primary', 'secondary', 'outline', 'ghost'],
      description: 'Semantic visual style variant.',
    },
    {
      name: 'size',
      label: 'Size',
      type: 'select',
      options: ['sm', 'md', 'lg'],
      description: 'Spacing and typography size step.',
    },
    {
      name: 'disabled',
      label: 'Disabled',
      type: 'boolean',
      description: 'Disables interaction and applies muted state.',
    },
    {
      name: 'fullWidth',
      label: 'Full Width',
      type: 'boolean',
      description: 'Expands button to fill parent width.',
    },
    {
      name: 'slotHtml',
      label: 'Label Text',
      type: 'text',
      description: 'Visible button label rendered into default slot.',
    },
  ],
  variants: [
    {
      id: 'primary',
      label: 'Primary (Default)',
      props: { variant: 'primary', size: 'md', disabled: false, fullWidth: false },
      slotHtml: 'Get Started',
    },
    {
      id: 'secondary',
      label: 'Secondary',
      props: { variant: 'secondary', size: 'md', disabled: false, fullWidth: false },
      slotHtml: 'Learn More',
    },
    {
      id: 'outline',
      label: 'Outline',
      props: { variant: 'outline', size: 'md', disabled: false, fullWidth: false },
      slotHtml: 'View Documentation',
    },
    {
      id: 'ghost',
      label: 'Ghost',
      props: { variant: 'ghost', size: 'md', disabled: false, fullWidth: false },
      slotHtml: 'Read Changelog',
    },
    {
      id: 'link',
      label: 'Anchor Link',
      props: { variant: 'primary', size: 'md', href: '/about', disabled: false, fullWidth: false },
      slotHtml: 'About Our Agency',
    },
    {
      id: 'disabled',
      label: 'Disabled',
      props: { variant: 'primary', size: 'md', disabled: true, fullWidth: false },
      slotHtml: 'Unavailable Action',
    },
  ],
  usageExamples: [
    {
      title: 'Primary button action',
      code: `---\nimport { Button } from '@agency/components';\n---\n\n<Button variant="primary" size="md">Get Started</Button>`,
    },
    {
      title: 'Navigation link styled as outline button',
      code: `---\nimport { Button } from '@agency/components';\n---\n\n<Button href="/contact" variant="outline">Schedule Discovery Call</Button>`,
    },
  ],
  expectedTabOrder: [
    {
      selector: '[data-story-preview] button, [data-story-preview] a[href]',
      role: 'button',
      description: 'Single focusable button or link receives focus on Tab.',
    },
  ],
  a11yNotes: [
    'All variants meet >= 4.5:1 WCAG AA contrast across default, dark, client-x, and client-y themes.',
    'Uses native <button> or <a href> with a 3px --color-focus-ring outline on :focus-visible.',
    'Automated checks do not replace manual testing with keyboard + NVDA/VoiceOver screen readers.',
  ],
};
