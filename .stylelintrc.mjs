import config from './tooling/stylelint/config.mjs';

export default {
  ...config,
  ignoreFiles: [...(config.ignoreFiles ?? []), 'packages/*/test/fixtures/**'],
};
