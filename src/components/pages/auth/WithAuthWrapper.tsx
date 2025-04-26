import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { CircularProgress, Box } from "@mui/material";
import { createClient } from "@supabase/supabase-js";
import { Auth0SupabaseClient } from "../../../supabase.client";

export const WithAuthWrapper: React.FC<{
  children: (accessToken: string) => JSX.Element;
}> = ({ children }) => {
  const [loading, setLoading] = useState(true);

  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      const fetchToken = async () => {
        const token = await getAccessTokenSilently();
        // Alternatively you can use (await auth0.getIdTokenClaims()).__raw to
        // use an ID token instead.
        setAccessToken(token);
      };
      fetchToken();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (accessToken) {
      const setup = async () => {
        console.log("Access token: ", accessToken);

        const supabaseClient = createClient(
          process.env.REACT_APP_SUPABASE_URL,
          process.env.REACT_APP_SUPABASE_ANON_KEY,
          {
            accessToken: async () => {
              return accessToken;
            },
          }
        );

        Auth0SupabaseClient.getInstance().initializeClient(supabaseClient);
        setLoading(false);
      };
      setup();
    }
  }, [accessToken]);

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        height="100vh"
      >
        <CircularProgress />
      </Box>
    );
  }

  return children(accessToken);
};
