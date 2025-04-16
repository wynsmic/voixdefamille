import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { CircularProgress, Box } from "@mui/material";
import { createClient } from "@supabase/supabase-js";
import { Auth0SupabaseClient } from "../../../supabase.client";

export const WithSupabaseSession = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [loading, setLoading] = useState(true);
  const { getAccessTokenSilently, isAuthenticated } = useAuth0();

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    const setup = async () => {
      const supabaseClient = createClient(
        process.env.REACT_APP_SUPABASE_URL,
        process.env.REACT_APP_SUPABASE_ANON_KEY,
        {
          accessToken: async () => {
            const accessToken = await getAccessTokenSilently();
            // Alternatively you can use (await auth0.getIdTokenClaims()).__raw to
            // use an ID token instead.
            console.log("Access Token:", accessToken);
            return accessToken;
          },
        }
      );

      const token = await getAccessTokenSilently();

      /*const { data, error } = await supabaseClient.auth.signInWithIdToken({
        provider: "oauth2", // or 'google' if it's raw Google ID token
        token,
      });
      const session = await supabaseClient.auth.getSession();
      console.log("Session:", session);
      */
      Auth0SupabaseClient.getInstance().initializeClient(supabaseClient);
      setLoading(false);
    };
    setup();
  }, [isAuthenticated]);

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

  return <>{children}</>;
};
