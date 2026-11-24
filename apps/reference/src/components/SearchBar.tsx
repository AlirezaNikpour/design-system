import { useEffect, useId, useMemo, useRef, useState } from 'react';
import styles from './SearchBar.module.css';

export interface SearchItem {
  id: string;
  label: string;
  category: string;
  summary: string;
  href: string;
}

interface SearchBarProps {
  items: SearchItem[];
}

export default function SearchBar({ items }: SearchBarProps) {
  const inputId = useId();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const trimmed = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!trimmed) return items.slice(0, 8);
    return items
      .filter(
        (item) =>
          item.label.toLowerCase().includes(trimmed) ||
          item.category.toLowerCase().includes(trimmed) ||
          item.summary.toLowerCase().includes(trimmed),
      )
      .slice(0, 10);
  }, [items, trimmed]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.wrapper} role="search">
      <label htmlFor={inputId} className={styles.srOnly}>
        Search components and design tokens
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        data-search-ready={hydrated ? 'true' : 'false'}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Search components or tokens..."
        className={styles.input}
      />

      {open && (
        <div id={listId} role="region" aria-label="Search results" className={styles.dropdown}>
          {matches.length === 0 ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyTitle}>No matches for &ldquo;{query}&rdquo;</p>
              <button
                type="button"
                className={styles.resetButton}
                onClick={() => {
                  setQuery('');
                }}
              >
                Clear search
              </button>
            </div>
          ) : (
            <ul className={styles.resultList}>
              {matches.map((item) => (
                <li key={item.id}>
                  <a href={item.href} className={styles.resultLink} onClick={() => setOpen(false)}>
                    <span className={styles.resultHeader}>
                      <span className={styles.resultTitle}>{item.label}</span>
                      <span className={styles.resultBadge}>{item.category}</span>
                    </span>
                    <span className={styles.resultSummary}>{item.summary}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
