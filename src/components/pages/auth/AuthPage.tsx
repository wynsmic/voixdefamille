import React, { useEffect, useState } from "react";
import { useAuth } from "../../../config/auth";
import { useNavigate } from "react-router-dom";

const AuthPage: React.FC = () => {
  const { loginWithRedirect, isAuthenticated, isLoading, error } = useAuth();
  const navigate = useNavigate();
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated) {
        window.alert("User is authenticated, redirecting to home page");
        navigate("/");
      } else {
        loginWithRedirect().catch((err) => {
          console.error("Auth0 Login Error:", err);
          setAuthError("Login failed. Please try again.");
        });
      }
    }
  }, [isAuthenticated, isLoading, loginWithRedirect, navigate]);
  if (error) {
    return <p style={{ color: "red" }}>"error" {error.message}</p>;
  }
  if (authError) {
    return <p style={{ color: "red" }}>"authError" {authError}</p>;
  }

  return <p>Redirecting to login...</p>;
};

export default AuthPage;
