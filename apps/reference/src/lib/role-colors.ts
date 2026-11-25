import type { AtlasRole } from '@agency/atlas';

/** Role palette shared by the WebGL scenes (which need literal colors) and DOM legends. */
export const ROLE_COLORS: Record<AtlasRole, string> = {
  route: '#7cf7d4',
  api: '#5ee0ff',
  layout: '#a597ff',
  template: '#c3a6ff',
  section: '#ff8cc6',
  block: '#ffa77a',
  ui: '#ffcf7a',
  component: '#ffb86b',
  content: '#9be7ff',
  schema: '#7aa2ff',
  lib: '#8bf7a0',
  tokens: '#ff7ad9',
  style: '#e99bff',
  asset: '#7c86a6',
  config: '#9aa1b8',
  script: '#b7bfd3',
  test: '#6f7892',
  doc: '#dfe3ee',
  ci: '#5ee0a0',
  data: '#9aa9ff',
  other: '#7c86a6',
};

export const ROLE_ORDER: AtlasRole[] = [
  'route',
  'api',
  'layout',
  'template',
  'section',
  'block',
  'component',
  'ui',
  'content',
  'schema',
  'lib',
  'tokens',
  'style',
  'asset',
  'config',
  'script',
  'test',
  'doc',
  'ci',
  'data',
  'other',
];

export function roleColor(role: AtlasRole): string {
  return ROLE_COLORS[role] ?? ROLE_COLORS.other;
}
