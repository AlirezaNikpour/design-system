import { useEffect, useId, useState } from 'react';
import type { ThemeId } from '@agency/tokens';
import styles from './ThemeSwitcher.module.css';

const THEME_OPTIONS: ReadonlyArray<{ id: ThemeId; label: string }> = [
  { id: 'default', label: 'Default Light' },
  { id: 'dark', label: 'Dark Slate' },
  { id: 'client-x', label: 'Client X (Sample)' },
  { id: 'client-y', label: 'Client Y (Sample)' },
];

const STORAGE_KEY = 'agency-ds-theme';

export default function ThemeSwitcher() {
  const selectId = useId();
  const [theme, setTheme] = useState<ThemeId>('default');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
    const current = document.documentElement.getAttribute('data-theme') as ThemeId | null;
    if (current && THEME_OPTIONS.some((t) => t.id === current)) {
      setTheme(current);
    }

    const onExternalThemeChange = (event: Event) => {
      const next = (event as CustomEvent<ThemeId>).detail;
      if (next && THEME_OPTIONS.some((t) => t.id === next)) {
        setTheme(next);
      }
    };
    window.addEventListener('agency:themechange', onExternalThemeChange);
    return () => window.removeEventListener('agency:themechange', onExternalThemeChange);
  }, []);

  function applyTheme(next: ThemeId) {
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
    window.dispatchEvent(new CustomEvent<ThemeId>('agency:themechange', { detail: next }));
  }

  return (
    <div className={styles.wrapper}>
      <label htmlFor={selectId} className={styles.label}>
        Theme
      </label>
      <select
        id={selectId}
        data-theme-ready={hydrated ? 'true' : 'false'}
        value={theme}
        onChange={(e) => applyTheme(e.target.value as ThemeId)}
        className={styles.select}
      >
        {THEME_OPTIONS.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
