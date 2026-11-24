import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Button from './Button.astro';

describe('Button.astro', () => {
  it('renders a native <button> by default with accessible slot label', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Button, {
      props: { variant: 'primary', size: 'md' },
      slots: { default: 'Submit Request' },
    });

    expect(html).toContain('<button');
    expect(html).toContain('type="button"');
    expect(html).toContain('Submit Request');
  });

  it('renders an anchor element with rel="noopener noreferrer" when href and target="_blank" are set', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Button, {
      props: { href: 'https://example.com', target: '_blank', variant: 'outline' },
      slots: { default: 'External Link' },
    });

    expect(html).toContain('<a ');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain('<button');
  });

  it('marks disabled anchor links with aria-disabled="true" and omits href', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Button, {
      props: { href: '/blocked', disabled: true },
      slots: { default: 'Disabled Link' },
    });

    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain('href="/blocked"');
  });
});
