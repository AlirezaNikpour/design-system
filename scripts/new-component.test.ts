import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  generateComponent,
  toKebabCase,
  validateComponentName,
  validateLayer,
} from './new-component.mjs';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('new-component generator', () => {
  it('validates PascalCase component names and architectural layers', () => {
    expect(() => validateComponentName('badge')).toThrow(/PascalCase/);
    expect(() => validateComponentName('123Bad')).toThrow(/PascalCase/);
    expect(() => validateComponentName('')).toThrow(/required/);
    expect(() => validateLayer('atoms')).toThrow(/Invalid or missing component type/);
    expect(validateComponentName('FeatureItem')).toBe('FeatureItem');
    expect(toKebabCase('FeatureItem')).toBe('feature-item');
  });

  it('creates all 5 required files and registers public export in barrel index.ts', () => {
    const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'agency-gen-'));
    tempDirs.push(sandbox);

    const pkgDir = path.join(sandbox, 'components');
    fs.mkdirSync(path.join(pkgDir, 'src', 'ui'), { recursive: true });
    fs.mkdirSync(path.join(pkgDir, 'src', 'blocks'), { recursive: true });
    fs.mkdirSync(path.join(pkgDir, 'src', 'sections'), { recursive: true });
    fs.writeFileSync(
      path.join(pkgDir, 'src', 'index.ts'),
      '// --- ui ---\n\n// --- blocks ---\n\n// --- sections ---\n',
      'utf8',
    );

    const created = generateComponent({
      name: 'Badge',
      type: 'ui',
      componentsPkgDir: pkgDir,
    });

    expect(fs.existsSync(created.files.astro)).toBe(true);
    expect(fs.existsSync(created.files.css)).toBe(true);
    expect(fs.existsSync(created.files.story)).toBe(true);
    expect(fs.existsSync(created.files.test)).toBe(true);
    expect(fs.existsSync(created.files.index)).toBe(true);

    const barrel = fs.readFileSync(path.join(pkgDir, 'src', 'index.ts'), 'utf8');
    expect(barrel).toContain("export { Badge, type BadgeProps } from './ui/Badge/index.js';");

    const storyCode = fs.readFileSync(created.files.story, 'utf8');
    expect(storyCode).toContain("slug: 'badge'");
    expect(storyCode).toContain("layer: 'ui'");

    expect(() =>
      generateComponent({ name: 'Badge', type: 'ui', componentsPkgDir: pkgDir }),
    ).toThrow(/already exists/);
  });
});
