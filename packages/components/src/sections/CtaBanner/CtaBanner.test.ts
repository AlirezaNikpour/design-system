import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import CtaBanner from './CtaBanner.astro';

describe('CtaBanner.astro', () => {
  it('renders heading, description, primary CTA, and optional secondary CTA', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(CtaBanner, {
      props: {
        eyebrow: 'Sample Banner',
        heading: 'Sample Call To Action',
        description: 'Supporting sample copy.',
        primaryAction: { label: 'Contact Us', href: '/contact' },
        secondaryAction: { label: 'View Work', href: '/work' },
        tone: 'primary',
      },
    });

    expect(html).toContain('Sample Call To Action');
    expect(html).toContain('Supporting sample copy.');
    expect(html).toContain('href="/contact"');
    expect(html).toContain('href="/work"');
  });
});
