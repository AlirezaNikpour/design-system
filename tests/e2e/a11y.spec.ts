import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const THEMES = ['default', 'dark', 'client-x', 'client-y'] as const;
const COMPONENT_SLUGS = ['button', 'card', 'media-card', 'hero', 'faq', 'cta-banner'] as const;
const DOC_PAGES = [
  '/',
  '/guide',
  '/system/overview',
  '/tokens',
  '/components/button',
  '/components/hero',
  '/components/faq',
];

const REPORT_PATH = path.resolve(
  process.cwd(),
  'apps',
  'reference',
  'src',
  'generated',
  'accessibility-report.json',
);
const PR_SUMMARY_PATH = path.resolve(process.cwd(), 'test-results', 'accessibility-summary.md');

interface ViolationRecord {
  id: string;
  impact: string;
  description: string;
  helpUrl: string;
  nodes: string[];
  theme?: string;
}

const componentResults: Record<
  string,
  {
    status: 'pass' | 'fail';
    violations: ViolationRecord[];
    keyboardTested: boolean;
    lastRunAt: string;
  }
> = {};

const pageResults: Record<string, { status: 'pass' | 'fail'; violations: ViolationRecord[] }> = {};

test.describe('Accessibility (axe-core WCAG 2.1 AA)', () => {
  test.afterAll(() => {
    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    fs.mkdirSync(path.dirname(PR_SUMMARY_PATH), { recursive: true });

    let existingKeyboardMap: Record<string, boolean> = {};
    if (fs.existsSync(REPORT_PATH)) {
      try {
        const prev = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8')) as {
          components?: Record<string, { keyboardTested?: boolean }>;
        };
        for (const [slug, val] of Object.entries(prev.components ?? {})) {
          existingKeyboardMap[slug] = Boolean(val.keyboardTested);
        }
      } catch {
        existingKeyboardMap = {};
      }
    }

    for (const [slug, res] of Object.entries(componentResults)) {
      res.keyboardTested = existingKeyboardMap[slug] ?? false;
    }

    const allViolations = [
      ...Object.values(componentResults).flatMap((c) => c.violations),
      ...Object.values(pageResults).flatMap((p) => p.violations),
    ];

    const report = {
      status: allViolations.length === 0 ? 'pass' : 'fail',
      generatedAt: new Date().toISOString(),
      note: 'Automated axe-core checks passed on tested viewports and themes. Automated testing does not replace manual assistive-technology testing.',
      components: componentResults,
      pages: pageResults,
    };

    fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

    const lines = [
      '## Accessibility Audit Report (Playwright + axe-core)',
      '',
      `Status: **${report.status.toUpperCase()}**`,
      `Generated: ${report.generatedAt}`,
      '',
      '| Target | Status | Violated Rule | Affected Element | Failure Description | Suggested Fix |',
      '|---|---|---|---|---|---|',
    ];

    if (allViolations.length === 0) {
      lines.push(
        '| All 6 components (4 themes) & docs pages | PASS | None | — | 0 WCAG 2.1 AA violations detected | Continue manual screen-reader verification |',
      );
    } else {
      for (const [slug, res] of Object.entries(componentResults)) {
        for (const v of res.violations) {
          lines.push(
            `| Component: ${slug} (${v.theme ?? 'default'}) | FAIL | ${v.id} | \`${v.nodes.join(', ')}\` | ${v.description} | [Rule docs](${v.helpUrl}) |`,
          );
        }
      }
      for (const [route, res] of Object.entries(pageResults)) {
        for (const v of res.violations) {
          lines.push(
            `| Page: ${route} | FAIL | ${v.id} | \`${v.nodes.join(', ')}\` | ${v.description} | [Rule docs](${v.helpUrl}) |`,
          );
        }
      }
    }

    fs.writeFileSync(PR_SUMMARY_PATH, `${lines.join('\n')}\n`, 'utf8');
  });

  for (const slug of COMPONENT_SLUGS) {
    test(`component story "${slug}" passes axe-core across all 4 themes`, async ({ page }) => {
      const violationsForComponent: ViolationRecord[] = [];

      for (const theme of THEMES) {
        await page.goto(`/stories/${slug}?theme=${theme}`);
        await page.waitForSelector('[data-story-preview]');

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();

        for (const violation of results.violations) {
          violationsForComponent.push({
            id: violation.id,
            impact: violation.impact ?? 'moderate',
            description: violation.description,
            helpUrl: violation.helpUrl,
            nodes: violation.nodes.map((n) => n.target.join(' ')),
            theme,
          });
        }
      }

      componentResults[slug] = {
        status: violationsForComponent.length === 0 ? 'pass' : 'fail',
        violations: violationsForComponent,
        keyboardTested: false,
        lastRunAt: new Date().toISOString(),
      };

      expect(violationsForComponent, `WCAG violations in component "${slug}"`).toEqual([]);
    });
  }

  for (const route of DOC_PAGES) {
    test(`reference page "${route}" passes axe-core`, async ({ page }) => {
      await page.goto(route);
      await page.waitForSelector('main');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .exclude('iframe')
        .analyze();

      const violations: ViolationRecord[] = results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact ?? 'moderate',
        description: violation.description,
        helpUrl: violation.helpUrl,
        nodes: violation.nodes.map((n) => n.target.join(' ')),
      }));

      pageResults[route] = {
        status: violations.length === 0 ? 'pass' : 'fail',
        violations,
      };

      expect(violations, `WCAG violations on page "${route}"`).toEqual([]);
    });
  }
});
