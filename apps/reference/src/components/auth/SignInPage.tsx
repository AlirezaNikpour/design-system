import styles from '../../styles/Auth.module.css';
import SignInPanel from './SignInPanel';
import { useAuthConfig } from './useAuthConfig';

export default function SignInPage({ nextUrl }: { nextUrl: string }) {
  const { config } = useAuthConfig();

  if (!config) {
    return (
      <div className={styles.card} aria-busy="true">
        <div className={styles.skeletonTitle} />
        <div className={styles.skeletonLine} />
        <div className={styles.skeletonBtn} />
      </div>
    );
  }

  return <SignInPanel nextUrl={nextUrl} config={config} />;
}