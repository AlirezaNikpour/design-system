import type { TokenCategory } from './primitives.js';

export interface SemanticTokenMeta {
  cssVar: `--${string}`;
  category: TokenCategory;
  description: string;
}

/**
 * Complete inventory of semantic tokens consumed by components and applications.
 */
export const SEMANTIC_TOKEN_SCHEMA: readonly SemanticTokenMeta[] = [
  // Colors
  {
    cssVar: '--color-primary',
    category: 'color',
    description: 'Primary interactive accent background',
  },
  {
    cssVar: '--color-primary-hover',
    category: 'color',
    description: 'Primary interactive hover background',
  },
  {
    cssVar: '--color-primary-contrast',
    category: 'color',
    description: 'Text/icon color on --color-primary',
  },
  { cssVar: '--color-secondary', category: 'color', description: 'Secondary action color' },
  {
    cssVar: '--color-secondary-hover',
    category: 'color',
    description: 'Secondary action hover color',
  },
  {
    cssVar: '--color-secondary-contrast',
    category: 'color',
    description: 'Text/icon color on --color-secondary',
  },
  { cssVar: '--color-surface', category: 'color', description: 'Default page background surface' },
  {
    cssVar: '--color-surface-raised',
    category: 'color',
    description: 'Elevated card and panel background',
  },
  {
    cssVar: '--color-surface-sunken',
    category: 'color',
    description: 'Recessed well, code, and table header surface',
  },
  { cssVar: '--color-text', category: 'color', description: 'Primary readable foreground ink' },
  {
    cssVar: '--color-text-muted',
    category: 'color',
    description: 'Secondary metadata and caption ink',
  },
  {
    cssVar: '--color-text-inverse',
    category: 'color',
    description: 'Foreground ink on high-contrast dark surfaces',
  },
  { cssVar: '--color-border', category: 'color', description: 'Subtle divider and card border' },
  {
    cssVar: '--color-border-strong',
    category: 'color',
    description: 'High-contrast interactive control border',
  },
  {
    cssVar: '--color-focus-ring',
    category: 'color',
    description: 'Keyboard focus outline indicator color',
  },
  {
    cssVar: '--color-success',
    category: 'color',
    description: 'Positive / passing status foreground',
  },
  {
    cssVar: '--color-success-surface',
    category: 'color',
    description: 'Positive / passing status background',
  },
  { cssVar: '--color-warning', category: 'color', description: 'Warning / caution foreground' },
  {
    cssVar: '--color-warning-surface',
    category: 'color',
    description: 'Warning / caution background',
  },
  { cssVar: '--color-danger', category: 'color', description: 'Error / destructive foreground' },
  {
    cssVar: '--color-danger-surface',
    category: 'color',
    description: 'Error / destructive background',
  },
  { cssVar: '--color-info', category: 'color', description: 'Informational status foreground' },
  {
    cssVar: '--color-info-surface',
    category: 'color',
    description: 'Informational status background',
  },

  // Typography
  {
    cssVar: '--font-body',
    category: 'typography',
    description: 'Body copy and UI control font family',
  },
  {
    cssVar: '--font-heading',
    category: 'typography',
    description: 'Display and section heading font family',
  },
  {
    cssVar: '--font-mono',
    category: 'typography',
    description: 'Code and token value monospace family',
  },
  { cssVar: '--text-xs', category: 'typography', description: 'Micro label font size' },
  { cssVar: '--text-sm', category: 'typography', description: 'Small UI and caption font size' },
  { cssVar: '--text-base', category: 'typography', description: 'Default body font size' },
  { cssVar: '--text-lg', category: 'typography', description: 'Lead paragraph font size' },
  { cssVar: '--text-xl', category: 'typography', description: 'Card / sub-section heading size' },
  { cssVar: '--text-2xl', category: 'typography', description: 'Section heading size' },
  { cssVar: '--text-3xl', category: 'typography', description: 'Page heading size' },
  { cssVar: '--text-4xl', category: 'typography', description: 'Hero display heading size' },
  { cssVar: '--leading-tight', category: 'typography', description: 'Tight heading line height' },
  { cssVar: '--leading-normal', category: 'typography', description: 'Standard UI line height' },
  {
    cssVar: '--leading-relaxed',
    category: 'typography',
    description: 'Long-form prose line height',
  },
  { cssVar: '--weight-regular', category: 'typography', description: 'Regular body weight' },
  { cssVar: '--weight-medium', category: 'typography', description: 'Medium UI weight' },
  { cssVar: '--weight-semibold', category: 'typography', description: 'Semibold emphasis weight' },
  { cssVar: '--weight-bold', category: 'typography', description: 'Bold heading weight' },

  // Spacing
  { cssVar: '--space-0', category: 'spacing', description: 'Zero spacing' },
  { cssVar: '--space-1', category: 'spacing', description: '4px micro gap' },
  { cssVar: '--space-2', category: 'spacing', description: '8px tight gap' },
  { cssVar: '--space-3', category: 'spacing', description: '12px compact padding' },
  { cssVar: '--space-4', category: 'spacing', description: '16px standard padding' },
  { cssVar: '--space-5', category: 'spacing', description: '20px comfortable spacing' },
  { cssVar: '--space-6', category: 'spacing', description: '24px card spacing' },
  { cssVar: '--space-8', category: 'spacing', description: '32px section grid gap' },
  { cssVar: '--space-10', category: 'spacing', description: '40px block spacing' },
  {
    cssVar: '--space-12',
    category: 'spacing',
    description: '48px compact section vertical padding',
  },
  {
    cssVar: '--space-16',
    category: 'spacing',
    description: '64px standard section vertical padding',
  },
  { cssVar: '--space-20', category: 'spacing', description: '80px hero vertical padding' },
  { cssVar: '--space-24', category: 'spacing', description: '96px spacious band padding' },
  { cssVar: '--container-max', category: 'spacing', description: 'Maximum page content width' },
  {
    cssVar: '--container-gutter',
    category: 'spacing',
    description: 'Responsive horizontal page gutter',
  },

  // Radii
  { cssVar: '--radius-none', category: 'radius', description: 'Square corners' },
  { cssVar: '--radius-sm', category: 'radius', description: 'Small badges and inputs' },
  { cssVar: '--radius-md', category: 'radius', description: 'Buttons and cards' },
  { cssVar: '--radius-lg', category: 'radius', description: 'Feature panels and banners' },
  { cssVar: '--radius-xl', category: 'radius', description: 'Hero containers' },
  { cssVar: '--radius-full', category: 'radius', description: 'Pills and circular buttons' },

  // Shadows
  { cssVar: '--shadow-none', category: 'shadow', description: 'Flat surface' },
  { cssVar: '--shadow-sm', category: 'shadow', description: 'Subtle card depth' },
  { cssVar: '--shadow-md', category: 'shadow', description: 'Interactive card hover depth' },
  { cssVar: '--shadow-lg', category: 'shadow', description: 'Overlay and modal depth' },

  // Z-Index
  { cssVar: '--z-base', category: 'zIndex', description: 'Base stacking order' },
  { cssVar: '--z-dropdown', category: 'zIndex', description: 'Dropdown menus and popovers' },
  { cssVar: '--z-sticky', category: 'zIndex', description: 'Sticky navigation bars' },
  { cssVar: '--z-overlay', category: 'zIndex', description: 'Modal backdrop' },
  { cssVar: '--z-modal', category: 'zIndex', description: 'Modal dialog content' },
  { cssVar: '--z-toast', category: 'zIndex', description: 'Toast notifications' },

  // Motion
  {
    cssVar: '--duration-instant',
    category: 'motion',
    description: 'Instant / reduced-motion duration',
  },
  { cssVar: '--duration-fast', category: 'motion', description: 'Hover and focus transitions' },
  {
    cssVar: '--duration-normal',
    category: 'motion',
    description: 'Disclosure and card transitions',
  },
  { cssVar: '--duration-slow', category: 'motion', description: 'Section entrance transitions' },
  { cssVar: '--ease-standard', category: 'motion', description: 'Default interactive easing' },
  { cssVar: '--ease-emphasized', category: 'motion', description: 'Expressive entrance easing' },
] as const;

export type SemanticTokenVar = (typeof SEMANTIC_TOKEN_SCHEMA)[number]['cssVar'];
export type SemanticTokenMap = Record<SemanticTokenVar, `var(--primitive-${string})`>;

export const BASE_SEMANTIC_TOKENS: SemanticTokenMap = {
  '--color-primary': 'var(--primitive-color-blue-700)',
  '--color-primary-hover': 'var(--primitive-color-blue-800)',
  '--color-primary-contrast': 'var(--primitive-color-white)',
  '--color-secondary': 'var(--primitive-color-slate-900)',
  '--color-secondary-hover': 'var(--primitive-color-slate-800)',
  '--color-secondary-contrast': 'var(--primitive-color-white)',
  '--color-surface': 'var(--primitive-color-white)',
  '--color-surface-raised': 'var(--primitive-color-slate-50)',
  '--color-surface-sunken': 'var(--primitive-color-slate-100)',
  '--color-text': 'var(--primitive-color-slate-900)',
  '--color-text-muted': 'var(--primitive-color-slate-600)',
  '--color-text-inverse': 'var(--primitive-color-white)',
  '--color-border': 'var(--primitive-color-slate-300)',
  '--color-border-strong': 'var(--primitive-color-slate-500)',
  '--color-focus-ring': 'var(--primitive-color-blue-700)',
  '--color-success': 'var(--primitive-color-green-700)',
  '--color-success-surface': 'var(--primitive-color-green-100)',
  '--color-warning': 'var(--primitive-color-amber-700)',
  '--color-warning-surface': 'var(--primitive-color-amber-100)',
  '--color-danger': 'var(--primitive-color-red-700)',
  '--color-danger-surface': 'var(--primitive-color-red-100)',
  '--color-info': 'var(--primitive-color-sky-700)',
  '--color-info-surface': 'var(--primitive-color-sky-100)',

  '--font-body': 'var(--primitive-font-sans)',
  '--font-heading': 'var(--primitive-font-sans)',
  '--font-mono': 'var(--primitive-font-mono)',
  '--text-xs': 'var(--primitive-text-xs)',
  '--text-sm': 'var(--primitive-text-sm)',
  '--text-base': 'var(--primitive-text-base)',
  '--text-lg': 'var(--primitive-text-lg)',
  '--text-xl': 'var(--primitive-text-xl)',
  '--text-2xl': 'var(--primitive-text-2xl)',
  '--text-3xl': 'var(--primitive-text-3xl)',
  '--text-4xl': 'var(--primitive-text-4xl)',
  '--leading-tight': 'var(--primitive-leading-tight)',
  '--leading-normal': 'var(--primitive-leading-normal)',
  '--leading-relaxed': 'var(--primitive-leading-relaxed)',
  '--weight-regular': 'var(--primitive-weight-regular)',
  '--weight-medium': 'var(--primitive-weight-medium)',
  '--weight-semibold': 'var(--primitive-weight-semibold)',
  '--weight-bold': 'var(--primitive-weight-bold)',

  '--space-0': 'var(--primitive-space-0)',
  '--space-1': 'var(--primitive-space-1)',
  '--space-2': 'var(--primitive-space-2)',
  '--space-3': 'var(--primitive-space-3)',
  '--space-4': 'var(--primitive-space-4)',
  '--space-5': 'var(--primitive-space-5)',
  '--space-6': 'var(--primitive-space-6)',
  '--space-8': 'var(--primitive-space-8)',
  '--space-10': 'var(--primitive-space-10)',
  '--space-12': 'var(--primitive-space-12)',
  '--space-16': 'var(--primitive-space-16)',
  '--space-20': 'var(--primitive-space-20)',
  '--space-24': 'var(--primitive-space-24)',
  '--container-max': 'var(--primitive-container-max)',
  '--container-gutter': 'var(--primitive-space-4)',

  '--radius-none': 'var(--primitive-radius-none)',
  '--radius-sm': 'var(--primitive-radius-sm)',
  '--radius-md': 'var(--primitive-radius-md)',
  '--radius-lg': 'var(--primitive-radius-lg)',
  '--radius-xl': 'var(--primitive-radius-xl)',
  '--radius-full': 'var(--primitive-radius-full)',

  '--shadow-none': 'var(--primitive-shadow-none)',
  '--shadow-sm': 'var(--primitive-shadow-sm)',
  '--shadow-md': 'var(--primitive-shadow-md)',
  '--shadow-lg': 'var(--primitive-shadow-lg)',

  '--z-base': 'var(--primitive-z-base)',
  '--z-dropdown': 'var(--primitive-z-dropdown)',
  '--z-sticky': 'var(--primitive-z-sticky)',
  '--z-overlay': 'var(--primitive-z-overlay)',
  '--z-modal': 'var(--primitive-z-modal)',
  '--z-toast': 'var(--primitive-z-toast)',

  '--duration-instant': 'var(--primitive-duration-instant)',
  '--duration-fast': 'var(--primitive-duration-fast)',
  '--duration-normal': 'var(--primitive-duration-normal)',
  '--duration-slow': 'var(--primitive-duration-slow)',
  '--ease-standard': 'var(--primitive-ease-standard)',
  '--ease-emphasized': 'var(--primitive-ease-emphasized)',
};
