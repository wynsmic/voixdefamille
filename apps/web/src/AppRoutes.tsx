import { Routes, Route, Outlet } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { ProjectPage } from './components/pages/project/ProjectPage';
import AuthPage from './components/pages/auth/AuthPage';
import { ProtectedRoute } from './components/pages/auth/ProtectedRoute';
import { Layout } from './Layout';
import { SyncUser } from './components/pages/auth/AuthSync';
import { WithAuthWrapper } from './components/pages/auth/WithAuthWrapper';
import ProjectListPage from './components/pages/projects-list/ProjectListPage';

// Lazy-loaded call page for performance
const CallPage = lazy(() => import('./components/pages/call/CallPage'));

export const AppRoutes = () => {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Auth route that triggers the Auth0 login */}
        <Route path="/auth" element={<AuthPage />} />

        {/* Call page without any authentication */}
        <Route
          path="/call"
          element={
            <Suspense fallback={<div>Initializing Call...</div>}>
              <CallPage />
            </Suspense>
          }
        />

        {/* Protected routes: Home and Project page */}
        <Route
          element={
            <ProtectedRoute>
              <WithAuthWrapper>{() => <Outlet />}</WithAuthWrapper>
            </ProtectedRoute>
          }
        >
          <Route
            path="/"
            element={
              <>
                <SyncUser />
                <ProjectListPage />
              </>
            }
          />
          <Route path="/projects/:id" element={<ProjectPage />} />
        </Route>
      </Route>
    </Routes>
  );
};
