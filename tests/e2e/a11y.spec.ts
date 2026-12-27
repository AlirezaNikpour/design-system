import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const DOC_PAGES = ['/', '/guide', '/sign-in'];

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
}

const pageResults: Record<string, { status: 'pass' | 'fail'; violations: ViolationRecord[] }> = {};

test.describe('Accessibility (axe-core WCAG 2.1 AA)', () => {
  test.afterAll(() => {
    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    fs.mkdirSync(path.dirname(PR_SUMMARY_PATH), { recursive: true });

    const allViolations = Object.values(pageResults).flatMap((p) => p.violations);

    const report = {
      status: allViolations.length === 0 ? 'pass' : 'fail',
      generatedAt: new Date().toISOString(),
      note: 'Automated axe-core checks passed on tested Atlas pages. Automated testing does not replace manual assistive-technology testing.',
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
        '| Atlas pages | PASS | None | — | 0 WCAG 2.1 AA violations detected | Continue manual screen-reader verification |',
      );
    } else {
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

  for (const route of DOC_PAGES) {
    test(`reference page "${route}" passes axe-core`, async ({ page }) => {
      await page.goto(route === '/' ? '/?demo' : route);
      if (route === '/') {
        await page.waitForSelector('[data-atlas-ready="true"]');
      } else {
        await page.waitForSelector('main');
      }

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
