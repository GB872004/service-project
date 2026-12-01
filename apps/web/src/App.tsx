import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth } from './auth/RequireAuth';
import { LoginPage } from './features/auth/LoginPage';
import { SignupPage } from './features/auth/SignupPage';
import { Layout } from './layout/Layout';
import { ROUTES } from './routes';
import { ThemeProvider } from './theme/ThemeContext';
import { ToastProvider } from './ui/Toast';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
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
      </ToastProvider>
    </ThemeProvider>
  );
}
