import React from "react";
import { Auth0Provider, useAuth0 } from "@auth0/auth0-react";

// Local dev escape hatch: set REACT_APP_AUTH_MODE=mock (plus a
// REACT_APP_MOCK_TOKEN minted by api/scripts/mint-dev-token.js) to run the
// app without reaching Auth0. Anything else keeps the real Auth0 flow.
const MOCK = process.env.REACT_APP_AUTH_MODE === "mock";

const mockAuth = {
  isAuthenticated: true,
  isLoading: false,
  error: undefined,
  user: {
    sub: "mock|localdev",
    email: "dev@local.test",
    given_name: "Local",
    family_name: "Dev",
    phone_number: "+33600000099",
  },
  getAccessTokenSilently: async () => process.env.REACT_APP_MOCK_TOKEN ?? "",
  loginWithRedirect: async () => {},
  logout: () => {},
} as unknown as ReturnType<typeof useAuth0>;

export const useAuth = (MOCK ? () => mockAuth : useAuth0) as typeof useAuth0;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) =>
  MOCK ? (
    <>{children}</>
  ) : (
    <Auth0Provider
      domain={process.env.REACT_APP_AUTH0_DOMAIN}
      clientId={process.env.REACT_APP_AUTH0_CLIENT_ID}
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience: "SupApi",
      }}
    >
      {children}
    </Auth0Provider>
  );
