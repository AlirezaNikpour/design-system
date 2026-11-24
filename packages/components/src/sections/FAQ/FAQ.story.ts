import type { ComponentStory } from '../../story-types.js';

export const story: ComponentStory = {
  name: 'FAQ',
  slug: 'faq',
  layer: 'sections',
  summary:
    'Zero-JavaScript accessible FAQ section built with native <details> and <summary> disclosure semantics.',
  status: 'stable',
  sourcePath: 'src/sections/FAQ/FAQ.astro',
  defaultProps: {
    heading: 'Frequently Asked Questions (Sample)',
    lead: 'Answers explaining how the agency Astro platform works across client projects.',
    headingLevel: 'h2',
    items: [
      {
        question: 'Why does the agency prefer native HTML disclosures over custom JS accordions?',
        answer:
          'Native <details> and <summary> elements work without runtime JavaScript, preserve built-in keyboard navigation, and reduce page weight.',
        defaultOpen: true,
      },
      {
        question: 'How do client projects switch visual themes?',
        answer:
          'By importing a single semantic theme stylesheet from @agency/tokens and setting data-theme on the document root.',
      },
      {
        question: 'Can we switch from Markdown collections to WordPress without editing pages?',
        answer:
          'Yes. Pages read from src/lib/content.ts, which implements the shared @agency/content interface across both adapters.',
      },
    ],
  },
  controls: [
    {
      name: 'heading',
      label: 'Section Heading',
      type: 'text',
      description: 'Main heading above the disclosure items.',
    },
    {
      name: 'lead',
      label: 'Lead Copy',
      type: 'text',
      description: 'Optional subtitle under the heading.',
    },
    {
      name: 'headingLevel',
      label: 'Heading Level',
      type: 'select',
      options: ['h2', 'h3'],
      description: 'Semantic heading rank.',
    },
  ],
  variants: [
    {
      id: 'default',
      label: 'Three Sample Questions (Default)',
      props: {
        heading: 'Frequently Asked Questions (Sample)',
        lead: 'Answers explaining how the agency Astro platform works across client projects.',
        headingLevel: 'h2',
        items: [
          {
            question:
              'Why does the agency prefer native HTML disclosures over custom JS accordions?',
            answer:
              'Native <details> and <summary> elements work without runtime JavaScript, preserve built-in keyboard navigation, and reduce page weight.',
            defaultOpen: true,
          },
          {
            question: 'How do client projects switch visual themes?',
            answer:
              'By importing a single semantic theme stylesheet from @agency/tokens and setting data-theme on the document root.',
          },
          {
            question: 'Can we switch from Markdown collections to WordPress without editing pages?',
            answer:
              'Yes. Pages read from src/lib/content.ts, which implements the shared @agency/content interface across both adapters.',
          },
        ],
      },
    },
    {
      id: 'collapsed',
      label: 'All Items Collapsed',
      props: {
        heading: 'Technical Platform FAQ (Sample)',
        headingLevel: 'h3',
        items: [
          {
            question: 'Does this section ship client JavaScript?',
            answer: 'No. Zero client JavaScript is required for FAQ expand/collapse behavior.',
          },
          {
            question: 'How are tokens enforced in CSS?',
            answer: 'Stylelint rejects hardcoded values outside semantic CSS variables.',
          },
        ],
      },
    },
  ],
  usageExamples: [
    {
      title: 'Standard FAQ block on service page',
      code: `---\nimport { FAQ } from '@agency/components';\n---\n\n<FAQ\n  heading="Common Questions"\n  items={[\n    { question: 'How fast are builds?', answer: 'Static HTML deploys in seconds.', defaultOpen: true },\n    { question: 'Is accessibility tested?', answer: 'Yes, via Playwright and axe-core in CI.' },\n  ]}\n/>`,
    },
  ],
  expectedTabOrder: [
    {
      selector: '[data-story-preview] summary',
      role: 'button',
      description: 'Each <summary> trigger receives keyboard focus in document order.',
    },
  ],
  a11yNotes: [
    'Built on native <details>/<summary> for guaranteed keyboard (Enter/Space) and screen-reader disclosure semantics without JS.',
    'Decorative `+` indicator is marked `aria-hidden="true"`.',
  ],
  manualPropsDocs: [
    {
      name: 'items',
      type: 'ReadonlyArray<{ question: string; answer: string; defaultOpen?: boolean }>',
      required: true,
      defaultValue: '—',
      description: 'Ordered list of FAQ question/answer items.',
    },
  ],
};
