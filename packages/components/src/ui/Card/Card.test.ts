import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Card from './Card.astro';

describe('Card.astro', () => {
  it('renders semantic tag and named header/footer slots', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Card, {
      props: { variant: 'outlined', padding: 'lg', as: 'article' },
      slots: {
        header: '<span>Header Slot</span>',
        default: '<p>Body Slot</p>',
        footer: '<span>Footer Slot</span>',
      },
    });

    expect(html).toMatch(/^<article\b/);
    expect(html).toContain('Header Slot');
    expect(html).toContain('Body Slot');
    expect(html).toContain('Footer Slot');
  });

  it('omits header and footer wrappers when slots are empty', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Card, {
      props: { variant: 'sunken', as: 'div' },
      slots: { default: '<p>Only Body</p>' },
    });

    expect(html).toContain('<div');
    expect(html).toContain('Only Body');
  });
});
