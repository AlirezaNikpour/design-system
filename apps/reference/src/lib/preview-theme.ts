import type { ThemeId } from '@agency/tokens';

export const PREVIEW_THEMES: ReadonlyArray<{ id: ThemeId; label: string; swatch: string }> = [
  { id: 'default', label: 'Default Light', swatch: 'var(--ref-text)' },
  { id: 'dark', label: 'Dark Slate', swatch: 'var(--ref-bg-elevated)' },
  { id: 'client-x', label: 'Client X (Sample)', swatch: 'var(--ref-accent-3)' },
  { id: 'client-y', label: 'Client Y (Sample)', swatch: 'var(--ref-accent)' },
];

export const PREVIEW_THEME_STORAGE_KEY = 'agency-ds-theme';
export const PREVIEW_THEME_EVENT = 'agency:themechange';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && PREVIEW_THEMES.some((t) => t.id === value);
}

export function getPreviewTheme(): ThemeId {
  const current = document.documentElement.getAttribute('data-preview-theme');
  return isThemeId(current) ? current : 'default';
}

/** Applies a product theme to every preview stage (never to the site frame) and persists it. */
export function setPreviewTheme(theme: ThemeId): void {
  document.documentElement.setAttribute('data-preview-theme', theme);
  document
    .querySelectorAll<HTMLElement>('[data-preview-stage]:not([data-theme-locked])')
    .forEach((stage) => {
      stage.setAttribute('data-theme', theme);
    });
  try {
    window.localStorage.setItem(PREVIEW_THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode); the in-page theme still applies
  }
  window.dispatchEvent(new CustomEvent<ThemeId>(PREVIEW_THEME_EVENT, { detail: theme }));
}
