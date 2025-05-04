import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { CircularProgress, Box } from "@mui/material";
import { createClient } from "@supabase/supabase-js";
import { Auth0SupabaseClient } from "../../../config/supabase.client";
import { setupAxiosInterceptors } from "../../../config/axios";

export const WithAuthWrapper: React.FC<{
  children: () => JSX.Element;
}> = ({ children }) => {
  const [loading, setLoading] = useState(true);

  const { isAuthenticated, getAccessTokenSilently } = useAuth0();

  useEffect(() => {
    if (isAuthenticated) {
      const setup = async () => {
        // supabase config
        const supabaseClient = createClient(
          process.env.REACT_APP_SUPABASE_URL,
          process.env.REACT_APP_SUPABASE_ANON_KEY,
          {
            accessToken: async () => {
              const token = await getAccessTokenSilently();
              console.log("Access token: ", token);
              return token;
            },
          }
        );
        Auth0SupabaseClient.getInstance().initializeClient(supabaseClient);

        //axios
        setupAxiosInterceptors(getAccessTokenSilently);

        setLoading(false);
      };
      setup();
    }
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

  return children();
};
