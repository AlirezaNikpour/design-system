import { BASE_SEMANTIC_TOKENS, type SemanticTokenMap } from './semantic.js';

export type ThemeId = 'default' | 'dark' | 'client-x' | 'client-y';

export interface ThemeDefinition {
  id: ThemeId;
  label: string;
  description: string;
  colorScheme: 'light' | 'dark';
  tokens: SemanticTokenMap;
}

export const THEME_DEFINITIONS: readonly ThemeDefinition[] = [
  {
    id: 'default',
    label: 'Default Light',
    description: 'Clean agency baseline theme with crisp cobalt accents and neutral surfaces.',
    colorScheme: 'light',
    tokens: BASE_SEMANTIC_TOKENS,
  },
  {
    id: 'dark',
    label: 'Dark Slate',
    description: 'High-contrast dark theme tuned for WCAG AA readability.',
    colorScheme: 'dark',
    tokens: {
      ...BASE_SEMANTIC_TOKENS,
      '--color-primary': 'var(--primitive-color-blue-400)',
      '--color-primary-hover': 'var(--primitive-color-blue-300)',
      '--color-primary-contrast': 'var(--primitive-color-navy-900)',
      '--color-secondary': 'var(--primitive-color-slate-100)',
      '--color-secondary-hover': 'var(--primitive-color-white)',
      '--color-secondary-contrast': 'var(--primitive-color-navy-900)',
      '--color-surface': 'var(--primitive-color-navy-900)',
      '--color-surface-raised': 'var(--primitive-color-navy-850)',
      '--color-surface-sunken': 'var(--primitive-color-navy-950)',
      '--color-text': 'var(--primitive-color-slate-100)',
      '--color-text-muted': 'var(--primitive-color-slate-400)',
      '--color-text-inverse': 'var(--primitive-color-navy-900)',
      '--color-border': 'var(--primitive-color-slate-700)',
      '--color-border-strong': 'var(--primitive-color-slate-500)',
      '--color-focus-ring': 'var(--primitive-color-blue-300)',
      '--color-success': 'var(--primitive-color-green-400)',
      '--color-success-surface': 'var(--primitive-color-green-950)',
      '--color-warning': 'var(--primitive-color-amber-400)',
      '--color-warning-surface': 'var(--primitive-color-amber-950)',
      '--color-danger': 'var(--primitive-color-red-300)',
      '--color-danger-surface': 'var(--primitive-color-red-950)',
      '--color-info': 'var(--primitive-color-sky-400)',
      '--color-info-surface': 'var(--primitive-color-sky-950)',
      '--shadow-sm': 'var(--primitive-shadow-dark-sm)',
      '--shadow-md': 'var(--primitive-shadow-dark-md)',
    },
  },
  {
    id: 'client-x',
    label: 'Client X — Editorial Studio (Sample)',
    description:
      'Sample client theme featuring warm paper surfaces, serif headings, sharp radii, and terracotta accents.',
    colorScheme: 'light',
    tokens: {
      ...BASE_SEMANTIC_TOKENS,
      '--color-primary': 'var(--primitive-color-terracotta-700)',
      '--color-primary-hover': 'var(--primitive-color-terracotta-800)',
      '--color-primary-contrast': 'var(--primitive-color-white)',
      '--color-secondary': 'var(--primitive-color-stone-800)',
      '--color-secondary-hover': 'var(--primitive-color-stone-900)',
      '--color-secondary-contrast': 'var(--primitive-color-stone-50)',
      '--color-surface': 'var(--primitive-color-stone-50)',
      '--color-surface-raised': 'var(--primitive-color-white)',
      '--color-surface-sunken': 'var(--primitive-color-stone-100)',
      '--color-text': 'var(--primitive-color-stone-900)',
      '--color-text-muted': 'var(--primitive-color-stone-600)',
      '--color-text-inverse': 'var(--primitive-color-stone-50)',
      '--color-border': 'var(--primitive-color-stone-300)',
      '--color-border-strong': 'var(--primitive-color-stone-500)',
      '--color-focus-ring': 'var(--primitive-color-terracotta-700)',
      '--font-heading': 'var(--primitive-font-serif)',
      '--radius-sm': 'var(--primitive-radius-2xs)',
      '--radius-md': 'var(--primitive-radius-xs)',
      '--radius-lg': 'var(--primitive-radius-sm)',
      '--radius-xl': 'var(--primitive-radius-md)',
    },
  },
  {
    id: 'client-y',
    label: 'Client Y — Technical SaaS (Sample)',
    description:
      'Sample client theme featuring cool mist surfaces, deep navy ink, rounded geometry, and emerald accents.',
    colorScheme: 'light',
    tokens: {
      ...BASE_SEMANTIC_TOKENS,
      '--color-primary': 'var(--primitive-color-emerald-700)',
      '--color-primary-hover': 'var(--primitive-color-emerald-800)',
      '--color-primary-contrast': 'var(--primitive-color-white)',
      '--color-secondary': 'var(--primitive-color-teal-700)',
      '--color-secondary-hover': 'var(--primitive-color-teal-800)',
      '--color-secondary-contrast': 'var(--primitive-color-white)',
      '--color-surface': 'var(--primitive-color-mist-50)',
      '--color-surface-raised': 'var(--primitive-color-white)',
      '--color-surface-sunken': 'var(--primitive-color-mist-100)',
      '--color-text': 'var(--primitive-color-ink-950)',
      '--color-text-muted': 'var(--primitive-color-slate-600)',
      '--color-text-inverse': 'var(--primitive-color-white)',
      '--color-border': 'var(--primitive-color-slate-300)',
      '--color-border-strong': 'var(--primitive-color-slate-500)',
      '--color-focus-ring': 'var(--primitive-color-emerald-700)',
      '--radius-sm': 'var(--primitive-radius-sm)',
      '--radius-md': 'var(--primitive-radius-lg)',
      '--radius-lg': 'var(--primitive-radius-xl)',
      '--radius-xl': 'var(--primitive-radius-xl)',
    },
  },
];
