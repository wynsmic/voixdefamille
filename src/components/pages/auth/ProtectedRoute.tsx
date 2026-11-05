import { Navigate } from "react-router-dom";
import { useAuth } from "../../../config/auth";

export const ProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <div>Loading...</div>;
  if (!isAuthenticated) return <Navigate to="/auth" replace />;

  return children;
};
