import { Routes, Route, Outlet } from 'react-router-dom';
import { ProjectPage } from './components/pages/project/ProjectPage';
import AuthPage from './components/pages/auth/AuthPage';
import { ProtectedRoute } from './components/pages/auth/ProtectedRoute';
import { Layout } from './Layout';
import AuthCallbackPage from './components/pages/auth/AuthCallbackPage';
import ProjectListPage from './components/pages/projects-list/ProjectListPage';

export const AppRoutes = () => {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Magic-link sign-in (docs/adr/0005-magic-link-identity.md) */}
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />

        {/* Protected routes: Home and Project page */}
        <Route
          element={
            <ProtectedRoute>
              <Outlet />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<ProjectListPage />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
        </Route>
      </Route>
    </Routes>
  );
};
