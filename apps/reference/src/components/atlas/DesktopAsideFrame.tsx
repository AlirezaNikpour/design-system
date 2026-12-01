import type { ReactNode } from 'react';
import styles from './Atlas.module.css';

interface Props {
  title: string;
  shortLabel: string;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Collapsible chrome for desktop Files / Details columns. */
export default function DesktopAsideFrame({
  title,
  shortLabel,
  collapsed,
  onToggle,
  children,
}: Props) {
  return (
    <div className={styles.desktopAsideFrame} data-collapsed={collapsed || undefined}>
      <DesktopAsideHead
        title={title}
        shortLabel={shortLabel}
        collapsed={collapsed}
        onToggle={onToggle}
      />
      <div className={styles.desktopAsideBody} data-open={collapsed ? 'false' : 'true'}>
        <div className={styles.desktopAsideBodyInner}>{children}</div>
      </div>
    </div>
  );
}

function DesktopAsideHead({
  title,
  shortLabel,
  collapsed,
  onToggle,
}: {
  title: string;
  shortLabel: string;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <div className={styles.desktopAsideHead}>
      <span className={styles.desktopAsideTitle} title={title}>
        {collapsed ? shortLabel : title}
      </span>
      <button
        type="button"
        className={styles.desktopAsideToggle}
        aria-expanded={!collapsed}
        aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
        onClick={onToggle}
      >
        ▾
      </button>
    </div>
  );
}