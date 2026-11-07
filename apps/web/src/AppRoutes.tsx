import { Routes, Route, Outlet } from 'react-router-dom';
import { ProjectPage } from './components/pages/project/ProjectPage';
import AuthPage from './components/pages/auth/AuthPage';
import { ProtectedRoute } from './components/pages/auth/ProtectedRoute';
import { Layout } from './Layout';
import { SyncUser } from './components/pages/auth/AuthSync';
import { WithAuthWrapper } from './components/pages/auth/WithAuthWrapper';
import ProjectListPage from './components/pages/projects-list/ProjectListPage';

export const AppRoutes = () => {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Auth route that triggers the Auth0 login */}
        <Route path="/auth" element={<AuthPage />} />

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
