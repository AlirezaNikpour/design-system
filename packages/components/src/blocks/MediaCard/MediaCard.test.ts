import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import MediaCard from './MediaCard.astro';

describe('MediaCard.astro', () => {
  it('renders image with required alt text, explicit dimensions, heading, and CTA button', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(MediaCard, {
      props: {
        title: 'Sample Media Card',
        description: 'Sample description copy.',
        imageSrc: '/sample-assets/sample-architecture.svg',
        imageAlt: 'Sample architecture illustration',
        badge: 'Sample',
        ctaLabel: 'Inspect',
        ctaHref: '/sample',
        headingLevel: 'h2',
      },
    });

    expect(html).toContain('alt="Sample architecture illustration"');
    expect(html).toContain('width="800"');
    expect(html).toContain('height="450"');
    expect(html).toContain('<h2');
    expect(html).toContain('href="/sample"');
    expect(html).toContain('Inspect');
  });

  it('omits badge and footer CTA when optional props are omitted', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(MediaCard, {
      props: {
        title: 'Minimal Card',
        description: 'Summary only.',
        imageSrc: '/sample-assets/sample-tokens.svg',
        imageAlt: 'Sample tokens graphic',
      },
    });

    expect(html).toContain('Minimal Card');
    expect(html).not.toContain('<a ');
  });
});
