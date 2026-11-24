import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const REPORT_PATH = path.resolve(
  process.cwd(),
  'apps',
  'reference',
  'src',
  'generated',
  'accessibility-report.json',
);

const INTERACTIVE_STORIES = [
  { slug: 'button', expectedTags: ['BUTTON'] },
  { slug: 'media-card', expectedTags: ['A'] },
  { slug: 'hero', expectedTags: ['A', 'A'] },
  { slug: 'faq', expectedTags: ['SUMMARY', 'SUMMARY', 'SUMMARY'] },
  { slug: 'cta-banner', expectedTags: ['A', 'A'] },
] as const;

const verifiedSlugs = new Set<string>();

test.describe('Real Keyboard Navigation & Focus Ring Verification', () => {
  test.afterAll(() => {
    if (!fs.existsSync(REPORT_PATH)) return;
    try {
      const report = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8')) as {
        components?: Record<string, { keyboardTested?: boolean }>;
      };
      for (const slug of verifiedSlugs) {
        if (report.components?.[slug]) {
          report.components[slug].keyboardTested = true;
        }
      }
      fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    } catch {
      // Ignore if report missing
    }
  });

  for (const story of INTERACTIVE_STORIES) {
    test(`story "${story.slug}" matches expected Tab order, shows focus ring, and has no focus trap`, async ({
      page,
    }) => {
      await page.goto(`/stories/${story.slug}`);
      await page.waitForSelector('[data-story-preview]');

      // Reset focus at top of document
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      });

      const recordedFocus: Array<{
        tagName: string;
        outlineStyle: string;
        outlineWidth: string;
        text: string;
      }> = [];

      for (let step = 0; step < story.expectedTags.length; step += 1) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el) return null;
          const style = window.getComputedStyle(el);
          return {
            tagName: el.tagName,
            outlineStyle: style.outlineStyle,
            outlineWidth: style.outlineWidth,
            text: (el.textContent ?? '').trim(),
          };
        });
        expect(info, `Tab step ${step + 1} lost focus`).not.toBeNull();
        recordedFocus.push(info!);
      }

      expect(recordedFocus.map((f) => f.tagName)).toEqual([...story.expectedTags]);

      // Verify visible focus ring on every focused interactive control
      for (const focused of recordedFocus) {
        expect(focused.outlineStyle).not.toBe('none');
        expect(Number.parseFloat(focused.outlineWidth)).toBeGreaterThanOrEqual(2);
      }

      // Pressing Tab past last interactive control must exit the component cleanly (no focus trap)
      await page.keyboard.press('Tab');
      const afterExitInsidePreview = await page.evaluate(() => {
        const preview = document.querySelector('[data-story-preview]');
        return Boolean(
          preview && document.activeElement && preview.contains(document.activeElement),
        );
      });
      expect(afterExitInsidePreview).toBe(false);

      verifiedSlugs.add(story.slug);
    });
  }

  test('FAQ native disclosures toggle open and closed via Enter and Space keys', async ({
    page,
  }) => {
    await page.goto('/stories/faq');
    await page.waitForSelector('[data-story-preview]');

    // Tab to second summary (initially collapsed)
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    const initiallyOpen = await page.evaluate(() => {
      const details = document.activeElement?.closest('details');
      return details?.open ?? null;
    });
    expect(initiallyOpen).toBe(false);

    await page.keyboard.press('Enter');
    const afterEnterOpen = await page.evaluate(() => {
      const details = document.activeElement?.closest('details');
      return details?.open ?? null;
    });
    expect(afterEnterOpen).toBe(true);

    await page.keyboard.press('Space');
    const afterSpaceOpen = await page.evaluate(() => {
      const details = document.activeElement?.closest('details');
      return details?.open ?? null;
    });
    expect(afterSpaceOpen).toBe(false);
  });
});
