import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  PRIMITIVE_BY_VAR,
  SEMANTIC_TOKEN_SCHEMA,
  THEME_DEFINITIONS,
  TOKEN_CATALOG,
} from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolveHex(ref) {
  const varName = ref.slice(4, -1).trim();
  const token = PRIMITIVE_BY_VAR.get(varName);
  if (!token) {
    throw new Error(`Missing primitive token ${varName}`);
  }
  return token.value;
}

describe('@agency/tokens canonical integrity', () => {
  it('defines every semantic token across all themes', () => {
    for (const theme of THEME_DEFINITIONS) {
      for (const meta of SEMANTIC_TOKEN_SCHEMA) {
        const ref = theme.tokens[meta.cssVar];
        expect(ref, `${theme.id} missing ${meta.cssVar}`).toBeDefined();
        const varName = ref.slice(4, -1).trim();
        expect(PRIMITIVE_BY_VAR.has(varName), `${theme.id} ${meta.cssVar} unknown ${varName}`).toBe(
          true,
        );
      }
    }
  });

  it('meets WCAG AA (>= 4.5:1) contrast for primary, text, and status pairs across every theme', () => {
    for (const theme of THEME_DEFINITIONS) {
      const surface = resolveHex(theme.tokens['--color-surface']);
      const raised = resolveHex(theme.tokens['--color-surface-raised']);
      const text = resolveHex(theme.tokens['--color-text']);
      const muted = resolveHex(theme.tokens['--color-text-muted']);
      const primary = resolveHex(theme.tokens['--color-primary']);
      const primaryHover = resolveHex(theme.tokens['--color-primary-hover']);
      const primaryContrast = resolveHex(theme.tokens['--color-primary-contrast']);
      const secondary = resolveHex(theme.tokens['--color-secondary']);
      const secondaryContrast = resolveHex(theme.tokens['--color-secondary-contrast']);
      const danger = resolveHex(theme.tokens['--color-danger']);
      const dangerSurface = resolveHex(theme.tokens['--color-danger-surface']);
      const success = resolveHex(theme.tokens['--color-success']);
      const successSurface = resolveHex(theme.tokens['--color-success-surface']);
      const warning = resolveHex(theme.tokens['--color-warning']);
      const warningSurface = resolveHex(theme.tokens['--color-warning-surface']);
      const info = resolveHex(theme.tokens['--color-info']);
      const infoSurface = resolveHex(theme.tokens['--color-info-surface']);

      expect(contrastRatio(text, surface), `${theme.id} text/surface`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(text, raised), `${theme.id} text/raised`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(muted, surface), `${theme.id} muted/surface`).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(muted, raised), `${theme.id} muted/raised`).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(primaryContrast, primary),
        `${theme.id} primaryContrast/primary`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(primaryContrast, primaryHover),
        `${theme.id} primaryContrast/primaryHover`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(secondaryContrast, secondary),
        `${theme.id} secondaryContrast/secondary`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(danger, surface), `${theme.id} danger/surface`).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrastRatio(danger, dangerSurface),
        `${theme.id} danger/dangerSurface`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(success, surface), `${theme.id} success/surface`).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrastRatio(success, successSurface),
        `${theme.id} success/successSurface`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(warning, surface), `${theme.id} warning/surface`).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrastRatio(warning, warningSurface),
        `${theme.id} warning/warningSurface`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(info, surface), `${theme.id} info/surface`).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(info, infoSurface),
        `${theme.id} info/infoSurface`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps generated theme CSS files and JSON catalog in sync with canonical TypeScript source', () => {
    expect(TOKEN_CATALOG.themes).toHaveLength(THEME_DEFINITIONS.length);
    for (const theme of THEME_DEFINITIONS) {
      const cssPath = path.join(__dirname, 'themes', `${theme.id}.css`);
      expect(fs.existsSync(cssPath)).toBe(true);
      const css = fs.readFileSync(cssPath, 'utf8');
      for (const meta of SEMANTIC_TOKEN_SCHEMA) {
        expect(css).toContain(`${meta.cssVar}:`);
      }
    }
  });
});
