import { useCallback, useEffect, useId, useState } from 'react';
import { GITHUB_REPO_SCOPES } from '../../lib/atlas/github-scopes';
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
    return 'Complete the captcha, then try again.';
  }
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'That email and password do not match.';
    case 'INVALID_EMAIL':
      return 'Enter a valid email address.';
    case 'PASSWORD_TOO_SHORT':
    case 'PASSWORD_TOO_LONG':
      return 'Use a password of at least 12 characters.';
    case 'USER_ALREADY_EXISTS':
      return 'An account with this email already exists. Sign in instead.';
    case 'USER_NOT_FOUND':
      return 'No account uses that email. Create one, or sign in with GitHub or Google.';
    case 'BANNED_USER':
    case 'USER_BANNED':
      return 'This account is suspended. Contact an administrator.';
    case 'FORBIDDEN':
    case 'EMAIL_NOT_ALLOWED':
      return 'This email is not on the allowlist for this app.';
    case 'TOO_MANY_REQUESTS':
      return 'Too many attempts. Wait a minute, then try again.';
    default:
      if (message && message.length < 160 && !/stack|error/i.test(message)) return message;
      return 'Sign-in failed. Check your details, or use GitHub or Google.';
  }
}

function fieldErrors(
  email: string,
  password: string,
  mode: Mode,
): { email?: string; password?: string } {
  const errors: { email?: string; password?: string } = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (password.length < 12) {
    errors.password =
      mode === 'sign-up'
        ? 'Use at least 12 characters.'
        : 'Password must be at least 12 characters.';
  }
  return errors;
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
  const [fields, setFields] = useState<{ email?: string; password?: string }>({});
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

  const runSocial = useCallback(
    async (provider: 'github' | 'google') => {
      setBusy(true);
      setError(null);
      try {
        const result = await signIn.social({
          provider,
          callbackURL: nextUrl,
          ...(provider === 'github' ? { scopes: [...GITHUB_REPO_SCOPES] } : {}),
        });
        if (result?.error) {
          setError(providerErrorMessage(result.error.code, result.error.message));
        }
      } catch {
        setError(
          provider === 'github'
            ? 'GitHub sign-in did not start. Confirm the OAuth callback URL matches this site.'
            : 'Google sign-in did not start. Confirm the OAuth callback URL matches this site.',
        );
      } finally {
        setBusy(false);
      }
    },
    [nextUrl],
  );

  const runEmail = useCallback(async () => {
    const local = fieldErrors(email, password, mode);
    setFields(local);
    if (local.email || local.password) return;
    if (captchaSiteKey && !captchaToken) {
      setError('Complete the captcha, then try again.');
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
  const showGoogle = config.methods.google;
  const showSocial = showGitHub || showGoogle;
  const canSignUp = config.signUpAllowed;
  const methodLead = [
    showGitHub ? 'GitHub' : null,
    showGoogle ? 'Google' : null,
    showEmail ? 'email' : null,
  ]
    .filter((item): item is string => Boolean(item))
    .join(', ')
    .replace(/, ([^,]*)$/, ', or $1');

  return (
    <div className={styles.card}>
      <header className={styles.header}>
        <p className={styles.kicker}>Required</p>
        <h1 className={styles.title} id={`${formId}-title`}>
          Sign in to Atlas
        </h1>
        <p className={styles.lead}>
          Atlas stays locked until you sign in
          {methodLead ? `. Use ${methodLead}.` : '.'}
        </p>
      </header>

      <div className={styles.actions}>
        {showGitHub ? (
          <button
            type="button"
            className={styles.githubBtn}
            disabled={busy}
            onClick={() => void runSocial('github')}
          >
            <GitHubIcon />
            Continue with GitHub
          </button>
        ) : null}

        {showGoogle ? (
          <button
            type="button"
            className={styles.githubBtn}
            disabled={busy}
            onClick={() => void runSocial('google')}
          >
            <GoogleIcon />
            Continue with Google
          </button>
        ) : null}

        {showSocial && showEmail ? (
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
                aria-invalid={fields.email ? true : undefined}
                aria-describedby={fields.email ? `${formId}-email-error` : undefined}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFields((f) => ({ ...f, email: undefined }));
                }}
              />
              {fields.email ? (
                <span className={styles.fieldError} id={`${formId}-email-error`}>
                  {fields.email}
                </span>
              ) : null}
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
                aria-invalid={fields.password ? true : undefined}
                aria-describedby={`${formId}-password-hint`}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFields((f) => ({ ...f, password: undefined }));
                }}
              />
              <span
                className={fields.password ? styles.fieldError : styles.hint}
                id={`${formId}-password-hint`}
              >
                {fields.password ?? 'At least 12 characters.'}
              </span>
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

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.82-.07-1.64-.23-2.43H12v4.6h6.46a5.52 5.52 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.55-5.17 3.55-8.8Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.93l-3.88-3c-1.08.74-2.47 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.27v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.27A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.27V6.64H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.36l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.6 4.58 1.79l3.43-3.43C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.27 6.64l4 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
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
