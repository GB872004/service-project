import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth } from './auth/RequireAuth';
import { LoginPage } from './features/auth/LoginPage';
import { Layout } from './layout/Layout';
import { Placeholder } from './pages/Placeholder';
import { ROUTES } from './routes';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<main className="narrow"><Placeholder title="Sign up" owner="Member 1" /></main>} />
          <Route element={<RequireAuth><Layout /></RequireAuth>}>
            <Route index element={<Navigate to="/projects" replace />} />
            {ROUTES.map((r) => (
              <Route key={r.path} path={r.path} element={<RequireAuth roles={r.roles}>{r.element}</RequireAuth>} />
            ))}
            <Route path="*" element={<p>Page not found.</p>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
