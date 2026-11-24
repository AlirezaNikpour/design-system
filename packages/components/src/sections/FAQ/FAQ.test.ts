import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import FAQ from './FAQ.astro';

describe('FAQ.astro', () => {
  it('renders native details/summary disclosures and aria-labelledby landmark', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FAQ, {
      props: {
        id: 'agency-faq',
        heading: 'Platform Questions',
        items: [
          { question: 'Question One?', answer: 'Answer One.', defaultOpen: true },
          { question: 'Question Two?', answer: 'Answer Two.' },
        ],
      },
    });

    expect(html).toContain('aria-labelledby="agency-faq-heading"');
    expect(html).toContain('<details');
    expect(html).toContain('<summary');
    expect(html).toContain('Question One?');
    expect(html).toContain('Answer Two.');
  });
});
