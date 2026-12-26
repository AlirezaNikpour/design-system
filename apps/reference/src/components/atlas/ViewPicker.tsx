import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAtlas, type AtlasView } from './store';
import { describeView, startHereViews, viewCatalog, VIEWS, MOBILE_MAP_VIEWS } from './viewModes';
import styles from './Atlas.module.css';

const MAP_ORDER: AtlasView[] = ['flow', 'galaxy', 'tree'];
const MAP_IDS = new Set<AtlasView>(MAP_ORDER);

export default function ViewPicker({ mobile = false }: { mobile?: boolean }) {
  const manifest = useAtlas((s) => s.manifest);
  const view = useAtlas((s) => s.view);
  const setView = useAtlas((s) => s.setView);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [mounted, setMounted] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const includeTree = !mobile;
  const views = mobile ? MOBILE_MAP_VIEWS : VIEWS;
  const current = describeView(view, manifest);
  const catalog = useMemo(
    () => viewCatalog(views, manifest, includeTree),
    [views, manifest, includeTree],
  );
  const start = useMemo(
    () => startHereViews(manifest, includeTree).map((id) => describeView(id, manifest)),
    [manifest, includeTree],
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return catalog;
    return catalog
      .map((group) => ({
        ...group,
        views: group.views.filter((item) =>
          `${item.label} ${item.hint} ${item.what} ${group.label}`.toLowerCase().includes(needle),
        ),
      }))
      .filter((group) => group.views.length > 0);
  }, [catalog, query]);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const id = window.requestAnimationFrame(() => searchRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!manifest) return null;

  const choose = (id: typeof view) => {
    setView(id);
    setOpen(false);
  };

  const maps = MAP_ORDER.filter((id) => includeTree || id !== 'tree')
    .map((id) => views.find((item) => item.id === id))
    .filter((item): item is (typeof views)[number] => Boolean(item));
  const lensActive = !MAP_IDS.has(view);
  const catalogLabel = lensActive ? current.label : 'Views';

  const catalogPanel = (
    <div
      className={mobile ? `${styles.viewCatalog} ${styles.viewCatalogMobile}` : styles.viewCatalog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-atlas-view-catalog=""
    >
      <div className={styles.viewCatalogHead}>
        <div>
          <p className={styles.flowKicker}>All views</p>
          <h2 id={titleId} className={styles.viewCatalogTitle}>
            Choose a question
          </h2>
          <p className={styles.viewCatalogLead}>
            Maps show the files. The other views group those same files to answer one question.
          </p>
        </div>
        <button type="button" className={styles.ghostButtonSm} onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      <label className={styles.viewCatalogSearch}>
        <span className={styles.srOnly}>Search views</span>
        <input
          ref={searchRef}
          type="search"
          value={query}
          placeholder="Search views"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className={styles.viewCatalogScroll}>
        {!query.trim() && (
          <section className={styles.viewCatalogGroup} aria-label="Start here">
            <header>
              <h3>Start here</h3>
              <p className={styles.viewCatalogBlurb}>A short path through this project.</p>
            </header>
            <ol className={styles.viewStartList}>
              {start.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={styles.viewCatalogItem}
                    aria-pressed={view === item.id}
                    onClick={() => choose(item.id)}
                  >
                    <span className={styles.viewStartIndex}>{index + 1}</span>
                    <span>
                      <strong>{item.label}</strong>
                      <em>{item.what}</em>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
        {filtered.map((group) => (
          <section key={group.family} className={styles.viewCatalogGroup}>
            <header>
              <h3>{group.label}</h3>
              <p className={styles.viewCatalogBlurb}>{group.blurb}</p>
            </header>
            <div className={styles.viewCatalogList}>
              {group.views.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.viewCatalogItem}
                  aria-pressed={view === item.id}
                  onClick={() => choose(item.id)}
                >
                  <span className={styles.viewTabIcon} aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <em>{item.what}</em>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
        {filtered.length === 0 && (
          <p className={styles.viewCatalogLead}>No views match that search.</p>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div
        className={mobile ? `${styles.viewTabs} ${styles.viewPickerMobile}` : styles.viewTabs}
        role="group"
        aria-label="Project view"
        data-atlas-view-switch=""
      >
        <div className={styles.viewTabScroll} role="group" aria-label="Maps">
          {maps.map((item) => (
            <button
              key={item.id}
              type="button"
              className={styles.viewTab}
              aria-pressed={view === item.id}
              title={item.hint}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`${styles.viewTab} ${styles.viewTabMore}`}
          aria-pressed={lensActive}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={lensActive ? `${current.label}, open views` : 'Views'}
          onClick={() => setOpen((value) => !value)}
        >
          <span className={styles.viewTabMoreLabel}>{catalogLabel}</span>
          <span
            className={styles.viewTabCaret}
            aria-hidden="true"
            data-open={open ? 'true' : undefined}
          />
        </button>
      </div>
      {open &&
        (mobile && mounted
          ? createPortal(
              <>
                <button
                  type="button"
                  className={styles.viewCatalogScrim}
                  aria-label="Close views"
                  onClick={() => setOpen(false)}
                />
                {catalogPanel}
              </>,
              document.body,
            )
          : !mobile && (
              <>
                <button
                  type="button"
                  className={styles.viewCatalogScrim}
                  aria-label="Close views"
                  onClick={() => setOpen(false)}
                />
                {catalogPanel}
              </>
            ))}
    </>
  );
}
