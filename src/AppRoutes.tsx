import { Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import HomePage from "./components/pages/homepage/Homepage";
import { ProjectPage } from "./components/pages/project/ProjectPage";
import AuthPage from "./components/pages/auth/AuthPage";
import { ProtectedRoute } from "./components/pages/auth/ProtectedRoute";
import { Layout } from "./Layout";
import { SyncUser } from "./components/pages/auth/AuthSync";
import { WithAuthWrapper } from "./components/pages/auth/WithAuthWrapper";

// Lazy-loaded call page for performance
const CallPage = lazy(() => import("./components/pages/call/CallPage"));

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
          path="/"
          element={
            <ProtectedRoute>
              <WithAuthWrapper>
                {(accessToken) => (
                  <>
                    <SyncUser accessToken={accessToken} />
                    <HomePage />
                  </>
                )}
              </WithAuthWrapper>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <ProtectedRoute>
              <ProjectPage />
            </ProtectedRoute>
          }
        />
      </Route>
    </Routes>
  );
};
