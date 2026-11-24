import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Hero from './Hero.astro';

describe('Hero.astro', () => {
  it('renders heading, lead, CTA links, and accessible hero image', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Hero, {
      props: {
        eyebrow: 'Sample Eyebrow',
        heading: 'Sample Hero Title',
        lead: 'Sample hero lead description.',
        primaryCta: { label: 'Start Now', href: '/start' },
        secondaryCta: { label: 'Learn More', href: '/docs' },
        image: { src: '/sample-assets/sample-architecture.svg', alt: 'Sample hero graphic' },
      },
    });

    expect(html).toContain('<h1');
    expect(html).toContain('Sample Hero Title');
    expect(html).toContain('href="/start"');
    expect(html).toContain('href="/docs"');
    expect(html).toContain('alt="Sample hero graphic"');
  });

  it('respects headingLevel="h2" and omits animation marker when animate=false', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Hero, {
      props: {
        heading: 'Secondary Hero',
        lead: 'Centered hero layout.',
        headingLevel: 'h2',
        align: 'center',
        animate: false,
      },
    });

    expect(html).toContain('<h2');
    expect(html).not.toContain('data-hero-animate="true"');
  });
});
