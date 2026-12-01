import { FormEvent, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import {
  IconBriefcase,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMail,
  IconMoon,
  IconSun,
  IconUser,
  IconZap,
} from '../../ui/Icons';
import { useToast } from '../../ui/Toast';
import { authApi } from './api';
import { AuthShowcaseAside } from './AuthShowcaseAside';

export function SignupPage() {
  const { user, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'freelancer' | 'client'>('freelancer');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/projects" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.signup({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
      login(res.accessToken, res.refreshToken);
      notify(`Welcome aboard, ${res.user.name}!`);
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

        <div className="auth-card" style={{ maxWidth: 468 }}>
          <div style={{ marginBottom: 22 }}>
            <h1>Create an account</h1>
            <p className="muted" style={{ margin: 0 }}>
              Choose how you&apos;d like to use MilestoneFlow.
            </p>
          </div>

          <form onSubmit={submit}>
            <div>
              <span style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                I want to
              </span>
              <div className="role-grid" role="radiogroup" aria-label="Account role">
                <button
                  type="button"
                  role="radio"
                  aria-checked={role === 'freelancer'}
                  className={`role-card ${role === 'freelancer' ? 'selected' : ''}`}
                  onClick={() => setRole('freelancer')}
                >
                  <span className="role-card-badge">
                    <IconZap size={17} />
                  </span>
                  <strong>Work as a Freelancer</strong>
                  <span>Deliver project milestones & get paid</span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={role === 'client'}
                  className={`role-card ${role === 'client' ? 'selected' : ''}`}
                  onClick={() => setRole('client')}
                >
                  <span className="role-card-badge">
                    <IconBriefcase size={17} />
                  </span>
                  <strong>Hire as a Client</strong>
                  <span>Create projects & approve deliverables</span>
                </button>
              </div>
            </div>

            <label>
              Full name
              <div className="input-group">
                <span className="input-icon">
                  <IconUser size={16} />
                </span>
                <input
                  type="text"
                  className="with-icon"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Youssef Mahmoud"
                />
              </div>
            </label>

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
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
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

            <label>
              Confirm password
              <div className="input-group">
                <span className="input-icon">
                  <IconLock size={16} />
                </span>
                <input
                  type={showPw ? 'text' : 'password'}
                  className="with-icon"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                />
              </div>
            </label>

            {error && <p role="alert" className="error">{error}</p>}

            <button
              type="submit"
              className="btn-primary"
              disabled={submitting}
              style={{ width: '100%', padding: '11px 16px', marginTop: 4 }}
            >
              {submitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="muted" style={{ textAlign: 'center', marginTop: 22, marginBottom: 0 }}>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
