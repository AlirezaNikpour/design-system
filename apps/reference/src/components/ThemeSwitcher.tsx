import { useEffect, useId, useState } from 'react';
import type { ThemeId } from '@agency/tokens';
import {
  getPreviewTheme,
  PREVIEW_THEME_EVENT,
  PREVIEW_THEMES,
  setPreviewTheme,
} from '../lib/preview-theme';
import styles from './ThemeSwitcher.module.css';

/** Chooses the product theme for component preview stages. The site frame always stays cinematic. */
export default function ThemeSwitcher() {
  const selectId = useId();
  const [theme, setTheme] = useState<ThemeId>('default');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
    setTheme(getPreviewTheme());
    const onExternalThemeChange = (event: Event) => {
      const next = (event as CustomEvent<ThemeId>).detail;
      if (next) setTheme(next);
    };
    window.addEventListener(PREVIEW_THEME_EVENT, onExternalThemeChange);
    return () => window.removeEventListener(PREVIEW_THEME_EVENT, onExternalThemeChange);
  }, []);

  const active = PREVIEW_THEMES.find((t) => t.id === theme) ?? PREVIEW_THEMES[0];

  return (
    <div className={styles.wrapper}>
      <span className={styles.dot} style={{ background: active?.swatch }} aria-hidden="true" />
      <label htmlFor={selectId} className={styles.label}>
        Preview theme
      </label>
      <select
        id={selectId}
        data-theme-ready={hydrated ? 'true' : 'false'}
        value={theme}
        onChange={(e) => {
          const next = e.target.value as ThemeId;
          setTheme(next);
          setPreviewTheme(next);
        }}
        className={styles.select}
      >
        {PREVIEW_THEMES.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
