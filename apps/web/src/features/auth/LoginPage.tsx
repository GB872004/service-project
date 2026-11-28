import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';

/**
 * PLACEHOLDER owned by Member 1: replace with the real Login page.
 * Contract: POST /api/auth/login { email, password } -> { accessToken, refreshToken }, then call login(...).
 */
export function LoginPage() {
  const { user, login } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/projects';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [devToken, setDevToken] = useState('');
  const [error, setError] = useState('');

  if (user) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const t = await api<{ accessToken: string; refreshToken: string }>('/auth/login', { method: 'POST', body: { email, password } });
      login(t.accessToken, t.refreshToken);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <main className="narrow">
      <h1>Log in</h1>
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit">Log in</button>
      </form>
      <p><Link to="/signup">Create an account</Link></p>

      {import.meta.env.DEV && (
        <details>
          <summary>Developer login (until auth-service exists)</summary>
          <p className="muted">Run <code>npm run dev-token -- freelancer</code> and paste the token.</p>
          <label>Token<textarea rows={3} value={devToken} onChange={(e) => setDevToken(e.target.value)} /></label>
          <button onClick={() => devToken.trim() && login(devToken.trim())}>Use token</button>
        </details>
      )}
    </main>
  );
}
