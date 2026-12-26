import { useEffect, useRef } from 'react';
import { readableProjectName } from './projectTitle';
import { useAtlas } from './store';
import { useMobileAtlas } from './useMobileAtlas';
import styles from './Atlas.module.css';

function crumbs(path: string | null, projectName: string): Array<{ label: string; path: string }> {
  if (!path || path === '.') return [{ label: projectName, path: '.' }];
  const parts = path.split('/');
  const out: Array<{ label: string; path: string }> = [{ label: projectName, path: '.' }];
  for (let i = 0; i < parts.length; i += 1) {
    const seg = parts.slice(0, i + 1).join('/');
    out.push({ label: parts[i]!, path: seg });
  }
  return out;
}

/** Breadcrumb + tree density / 2D map controls above the stage. */
export default function TreeToolbar() {
  const manifest = useAtlas((s) => s.manifest);
  const githubProject = useAtlas((s) => s.githubProject);
  const selected = useAtlas((s) => s.selected);
  const treeDensity = useAtlas((s) => s.treeDensity);
  const treeMap = useAtlas((s) => s.treeMap);
  const setTreeDensity = useAtlas((s) => s.setTreeDensity);
  const setTreeMap = useAtlas((s) => s.setTreeMap);
  const select = useAtlas((s) => s.select);
  const mobile = useMobileAtlas();
  const crumbRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = crumbRef.current;
    if (!nav) return;
    const current = nav.querySelector<HTMLElement>('[aria-current="location"]');
    current?.scrollIntoView({ inline: 'end', block: 'nearest' });
  }, [selected]);

  if (!manifest) return null;
  const parts = crumbs(
    selected,
    readableProjectName(manifest.projectName, githubProject?.fullName),
  );

  return (
    <div
      className={styles.treeToolbar}
      data-atlas-tree-toolbar
      data-mobile-compact={mobile || undefined}
      aria-label="Tree view controls"
    >
      <nav ref={crumbRef} className={styles.treeCrumb} aria-label="Current path">
        {parts.map((part, i) => (
          <span key={`${part.path}-${i}`} className={styles.treeCrumbItem}>
            {i > 0 && (
              <span className={styles.treeCrumbSep} aria-hidden="true">
                /
              </span>
            )}
            <button
              type="button"
              className={styles.treeCrumbBtn}
              aria-current={i === parts.length - 1 ? 'location' : undefined}
              onClick={() => select(part.path)}
            >
              {part.label}
            </button>
          </span>
        ))}
      </nav>
      <div className={styles.treeModes} role="group" aria-label="Tree layout options">
        <button
          type="button"
          className={styles.treeModeBtn}
          aria-pressed={treeDensity === 'compact'}
          title="Folders only — best for large projects"
          onClick={() => setTreeDensity('compact')}
        >
          Folders only
        </button>
        <button
          type="button"
          className={styles.treeModeBtn}
          aria-pressed={treeDensity === 'files'}
          title="Show file leaves around each folder"
          onClick={() => setTreeDensity('files')}
        >
          Show files
        </button>
        {!mobile && (
          <>
            <span className={styles.treeModeDivider} aria-hidden="true" />
            <button
              type="button"
              className={styles.treeModeBtn}
              aria-pressed={treeMap === '3d'}
              onClick={() => setTreeMap('3d')}
            >
              3D tree
            </button>
            <button
              type="button"
              className={styles.treeModeBtn}
              aria-pressed={treeMap === '2d'}
              title="Icicle map — easier to read than orbit controls"
              onClick={() => setTreeMap('2d')}
            >
              2D map
            </button>
          </>
        )}
      </div>
    </div>
  );
}
