import { useCallback, useEffect, useId, useState } from 'react';
import { signIn, signUp, useSession } from '../../lib/auth-client';
import type { AuthPublicConfig } from '../../lib/auth/config';
import styles from '../../styles/Auth.module.css';
import TurnstileField from './TurnstileField';

type Mode = 'sign-in' | 'sign-up';

function providerErrorMessage(code: string | undefined, message?: string): string {
  if (
    code === 'MISSING_RESPONSE' ||
    code === 'VERIFICATION_FAILED' ||
    /captcha/i.test(code ?? '') ||
    /captcha/i.test(message ?? '')
  ) {
    return 'Please complete the captcha and try again.';
  }
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'Email or password is incorrect.';
    case 'USER_ALREADY_EXISTS':
      return 'An account with this email already exists. Try signing in.';
    case 'FORBIDDEN':
    case 'EMAIL_NOT_ALLOWED':
      return 'This email is not allowed to use this application.';
    default:
      return 'We could not complete that request. Try again or use GitHub.';
  }
}

export default function SignInPanel({
  nextUrl,
  config,
}: {
  nextUrl: string;
  config: AuthPublicConfig;
}) {
  const formId = useId();
  const { data: session, isPending } = useSession();
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  const captchaSiteKey = config.captcha?.siteKey ?? null;

  useEffect(() => {
    if (session?.user) {
      window.location.replace(nextUrl);
    }
  }, [session?.user, nextUrl]);

  const resetCaptcha = useCallback(() => {
    setCaptchaToken(null);
    setCaptchaResetKey((n) => n + 1);
  }, []);

  const runGitHub = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn.social({ provider: 'github', callbackURL: nextUrl });
    } catch {
      setError('GitHub sign-in could not start. Check OAuth callback URL and credentials.');
    } finally {
      setBusy(false);
    }
  }, [nextUrl]);

  const runEmail = useCallback(async () => {
    if (captchaSiteKey && !captchaToken) {
      setError('Please complete the captcha and try again.');
      return;
    }
    setBusy(true);
    setError(null);
    const fetchOptions = captchaToken
      ? { headers: { 'x-captcha-response': captchaToken } }
      : undefined;
    try {
      const result =
        mode === 'sign-in'
          ? await signIn.email({
              email: email.trim(),
              password,
              callbackURL: nextUrl,
              fetchOptions,
            })
          : await signUp.email({
              email: email.trim(),
              password,
              name: email.trim().split('@')[0] ?? 'Atlas user',
              callbackURL: nextUrl,
              fetchOptions,
            });
      if (result.error) {
        setError(providerErrorMessage(result.error.code, result.error.message));
        resetCaptcha();
      }
    } catch {
      setError('Something went wrong. Try again in a moment.');
      resetCaptcha();
    } finally {
      setBusy(false);
    }
  }, [captchaSiteKey, captchaToken, email, mode, password, nextUrl, resetCaptcha]);

  if (!config.enabled) {
    return (
      <div className={styles.card}>
        <h1 className={styles.title}>Sign-in unavailable</h1>
        <p className={styles.lead}>
          Authentication is not configured for this environment. You can still use Atlas without an
          account.
        </p>
      </div>
    );
  }

  if (isPending && !session?.user) {
    return (
      <div className={styles.card} aria-busy="true">
        <div className={styles.skeletonTitle} />
        <div className={styles.skeletonLine} />
        <div className={styles.skeletonBtn} />
      </div>
    );
  }

  const showEmail = config.methods.email;
  const showGitHub = config.methods.github;
  const canSignUp = config.signUpAllowed;

  return (
    <div className={styles.card}>
      <header className={styles.header}>
        <p className={styles.kicker}>Optional account</p>
        <h1 className={styles.title} id={`${formId}-title`}>
          Sign in to Atlas
        </h1>
        <p className={styles.lead}>
          Local analysis never requires login. An account reserves your seat for hosted snapshots
          and team APIs as they launch.
        </p>
      </header>

      <div className={styles.actions}>
        {showGitHub ? (
          <button
            type="button"
            className={styles.githubBtn}
            disabled={busy}
            onClick={() => void runGitHub()}
          >
            <GitHubIcon />
            Continue with GitHub
          </button>
        ) : null}

        {showGitHub && showEmail ? (
          <p className={styles.divider} role="separator">
            <span>or</span>
          </p>
        ) : null}

        {showEmail ? (
          <form
            className={styles.form}
            aria-labelledby={`${formId}-title`}
            onSubmit={(e) => {
              e.preventDefault();
              void runEmail();
            }}
          >
            <label className={styles.field} htmlFor={`${formId}-email`}>
              <span className={styles.label}>Work email</span>
              <input
                id={`${formId}-email`}
                className={styles.input}
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className={styles.field} htmlFor={`${formId}-password`}>
              <span className={styles.label}>Password</span>
              <input
                id={`${formId}-password`}
                className={styles.input}
                type="password"
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                required
                minLength={12}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {captchaSiteKey ? (
              <TurnstileField
                siteKey={captchaSiteKey}
                onToken={setCaptchaToken}
                resetKey={`${mode}-${captchaResetKey}`}
              />
            ) : null}
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={busy || Boolean(captchaSiteKey && !captchaToken)}
            >
              {mode === 'sign-in' ? 'Sign in' : 'Create account'}
            </button>
            {canSignUp ? (
              <button
                type="button"
                className={styles.textBtn}
                disabled={busy}
                onClick={() => {
                  setError(null);
                  resetCaptcha();
                  setMode((m) => (m === 'sign-in' ? 'sign-up' : 'sign-in'));
                }}
              >
                {mode === 'sign-in' ? 'Create an account' : 'Already have an account? Sign in'}
              </button>
            ) : null}
          </form>
        ) : null}
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function GitHubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.645-3.66-1.455-3.66-1.455-.495-1.26-1.215-1.59-1.215-1.59-.99-.675.075-.66.075-.66 1.095 0 1.575 1.125 1.575 1.125.975 1.695 2.565 1.2 3.195.915.105-.705.375-1.2.675-1.53-2.385-.27-4.905-1.215-4.905-5.385 0-1.185.42-2.16 1.125-2.925-.12-.27-.495-1.335.12-2.775 0 0 .915-.285 3.015 1.14.885-.255 1.83-.39 2.775-.39.945 0 1.89.135 2.775.39 2.1-1.425 3.015-1.14 3.015-1.14.615 1.44.24 2.505.12 2.775.705.765 1.125 1.74 1.125 2.925 0 4.185-2.535 5.115-4.935 5.385.39.33.735 1.005.735 2.025 0 1.47-.015 2.655-.015 3.015 0 .315.225.69.84.57A12.01 12.01 0 0 0 24 12c0-6.63-5.37-12-12-12Z"
      />
    </svg>
  );
}
