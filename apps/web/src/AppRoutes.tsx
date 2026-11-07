import { Navigate, Outlet, Route, Routes, useParams } from 'react-router-dom';
import { ProjectPage } from './components/pages/project/ProjectPage';
import AuthPage from './components/pages/auth/AuthPage';
import { ProtectedRoute } from './components/pages/auth/ProtectedRoute';
import { Layout } from './Layout';
import AuthCallbackPage from './components/pages/auth/AuthCallbackPage';
import ProjectListPage from './components/pages/projects-list/ProjectListPage';
import { PublicLayout } from './components/public/PublicLayout';
import { LandingPage } from './components/public/LandingPage';
import { OffrirPage } from './components/public/OffrirPage';
import { LegalPage } from './components/public/LegalPage';
import { MerciPage } from './components/public/MerciPage';
import { GiftCardPage } from './components/public/GiftCardPage';

/** Old project links (before the public site took "/") keep working. */
const LegacyProjectRedirect = () => {
  const { id } = useParams();
  return <Navigate to={`/espace/projets/${id ?? ''}`} replace />;
};

export const AppRoutes = () => {
  return (
    <Routes>
      {/* Public site: sale, gift, legal pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/offrir" element={<OffrirPage />} />
        <Route path="/offrir/merci" element={<MerciPage />} />
        <Route path="/bon-cadeau/:token" element={<GiftCardPage />} />
        <Route path="/mentions-legales" element={<LegalPage slug="mentions-legales" />} />
        <Route path="/cgv" element={<LegalPage slug="cgv" />} />
        <Route path="/confidentialite" element={<LegalPage slug="confidentialite" />} />
      </Route>

      <Route element={<Layout />}>
        {/* Magic-link sign-in (docs/adr/0005-magic-link-identity.md) */}
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />

        {/* Signed-in family space */}
        <Route
          element={
            <ProtectedRoute>
              <Outlet />
            </ProtectedRoute>
          }
        >
          <Route path="/espace" element={<ProjectListPage />} />
          <Route path="/espace/projets/:id" element={<ProjectPage />} />
        </Route>
      </Route>
      <Route path="/projects/:id" element={<LegacyProjectRedirect />} />
    </Routes>
  );
};
