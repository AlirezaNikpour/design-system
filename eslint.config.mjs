import { createBaseConfig } from './tooling/eslint/base.mjs';

export default createBaseConfig({ extraIgnores: ['packages/*/test/fixtures/**'] });
