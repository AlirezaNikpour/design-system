import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { navigate } from 'astro:transitions/client';
import styles from './CommandPalette.module.css';

export interface PaletteItem {
  id: string;
  label: string;
  category: string;
  summary: string;
  href: string;
}

interface CommandPaletteProps {
  items: PaletteItem[];
}

function score(item: PaletteItem, query: string): number {
  const label = item.label.toLowerCase();
  if (label === query) return 100;
  if (label.startsWith(query)) return 80;
  if (label.includes(query)) return 60;
  if (item.category.toLowerCase().includes(query)) return 30;
  if (item.summary.toLowerCase().includes(query)) return 20;
  // Loose subsequence match ("mdc" -> "MediaCard")
  let idx = 0;
  for (const ch of label) if (ch === query[idx]) idx += 1;
  return idx === query.length ? 10 : 0;
}

export default function CommandPalette({ items }: CommandPaletteProps) {
  const dialogId = useId();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setHydrated(true);
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);

  const trimmed = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!trimmed)
      return items
        .filter((i) => i.category === 'Page' || i.category === 'Action')
        .concat(items.filter((i) => i.category !== 'Page' && i.category !== 'Action').slice(0, 8));
    return items
      .map((item) => ({ item, s: score(item, trimmed) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s || a.item.label.localeCompare(b.item.label))
      .slice(0, 12)
      .map((r) => r.item);
  }, [items, trimmed]);

  useEffect(() => setActive(0), [trimmed]);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((v) => !v);
      } else if (event.key === '/' && !typing && !open) {
        event.preventDefault();
        setOpen(true);
      }
    }
    function onOpenRequest() {
      setOpen(true);
    }
    document.addEventListener('keydown', onKey);
    window.addEventListener('agency:open-palette', onOpenRequest);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('agency:open-palette', onOpenRequest);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    inputRef.current?.focus();
    const trigger = triggerRef.current;
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      trigger?.focus();
    };
  }, [open]);

  function go(item: PaletteItem | undefined) {
    if (!item) return;
    setOpen(false);
    setQuery('');
    if (item.href.startsWith('#') || item.href.startsWith('event:')) {
      window.dispatchEvent(new CustomEvent(item.href.replace(/^event:/, ''), { detail: item }));
      return;
    }
    void navigate(item.href);
  }

  function onInputKey(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => (matches.length ? (i + 1) % matches.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => (matches.length ? (i - 1 + matches.length) % matches.length : 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      go(matches[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      // Keep focus inside the dialog: the input is its only tabbable control
      event.preventDefault();
    }
  }

  useEffect(() => {
    document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        data-search-ready={hydrated ? 'true' : 'false'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        onClick={() => setOpen(true)}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={styles.triggerIcon}
        >
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className={styles.triggerText}>Search</span>
        <kbd className={styles.kbd}>{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>

      {open && (
        <div
          className={styles.overlay}
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <div
            id={dialogId}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className={styles.dialog}
          >
            <div className={styles.inputRow}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden="true"
                className={styles.inputIcon}
              >
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
                <path
                  d="m20 20-3.5-3.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={matches[active] ? `${listId}-opt-${active}` : undefined}
                aria-label="Search components, tokens and pages"
                placeholder="Search components, tokens, pages…"
                className={styles.input}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKey}
              />
              <kbd className={styles.kbd}>Esc</kbd>
            </div>

            <div role="region" aria-label="Search results" className={styles.results}>
              {matches.length === 0 ? (
                <div className={styles.empty}>
                  <p>No matches for &ldquo;{query}&rdquo;</p>
                  <button
                    type="button"
                    className={styles.reset}
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <ul id={listId} role="listbox" aria-label="Results" className={styles.list}>
                  {matches.map((item, i) => (
                    <li
                      key={item.id}
                      id={`${listId}-opt-${i}`}
                      role="option"
                      aria-selected={i === active}
                      className={styles.option}
                      data-active={i === active}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(item)}
                    >
                      <span className={styles.optionMain}>
                        <span className={styles.optionLabel}>{item.label}</span>
                        <span className={styles.optionSummary}>{item.summary}</span>
                      </span>
                      <span className={styles.badge}>{item.category}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={styles.footer} aria-hidden="true">
              <span>
                <kbd className={styles.kbd}>↑</kbd> <kbd className={styles.kbd}>↓</kbd> move
              </span>
              <span>
                <kbd className={styles.kbd}>Enter</kbd> open
              </span>
              <span>
                <kbd className={styles.kbd}>/</kbd> anywhere to search
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
