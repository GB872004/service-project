import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { IconEye, IconEyeOff, IconLock, IconMail, IconMoon, IconSun } from '../../ui/Icons';
import { useToast } from '../../ui/Toast';
import { authApi } from './api';
import { AuthShowcaseAside } from './AuthShowcaseAside';

export function LoginPage() {
  const { user, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/projects';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await authApi.login({ email: email.trim(), password });
      login(res.accessToken, res.refreshToken);
      notify(`Welcome back, ${res.user.name}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <AuthShowcaseAside />

      <div className="auth-main">
        <div className="auth-floating-bar">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <IconMoon size={17} /> : <IconSun size={17} />}
          </button>
        </div>

        <div className="auth-card">
          <div style={{ marginBottom: 26 }}>
            <h1>Welcome back</h1>
            <p className="muted" style={{ margin: 0 }}>
              Sign in with your email to continue to your projects.
            </p>
          </div>

          <form onSubmit={submit}>
            <label>
              Email
              <div className="input-group">
                <span className="input-icon">
                  <IconMail size={16} />
                </span>
                <input
                  type="email"
                  className="with-icon"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="youssef.mahmoud@gmail.com"
                />
              </div>
            </label>

            <label>
              Password
              <div className="input-group">
                <span className="input-icon">
                  <IconLock size={16} />
                </span>
                <input
                  type={showPw ? 'text' : 'password'}
                  className="with-icon"
                  style={{ paddingRight: 44 }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                </button>
              </div>
            </label>

            {error && <p role="alert" className="error">{error}</p>}

            <button
              type="submit"
              className="btn-primary"
              disabled={submitting}
              style={{ width: '100%', padding: '11px 16px', marginTop: 4 }}
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="muted" style={{ textAlign: 'center', marginTop: 24, marginBottom: 0 }}>
            Don&apos;t have an account? <Link to="/signup">Sign up</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
