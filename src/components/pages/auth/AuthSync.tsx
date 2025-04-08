// src/AuthSync.tsx
import { useEffect } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { supabase } from "../../../supabase.client";

const AuthSync = () => {
  const { getAccessTokenSilently, user, isAuthenticated } = useAuth0();

  useEffect(() => {
    const fetchAndSetSession = async () => {
      if (!isAuthenticated || !user) return;

      try {
        console.log("accessToken");
        const accessToken = await getAccessTokenSilently();
        console.log(accessToken);
        await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: "", // Not always needed if using short sessions
        });
      } catch (error) {
        console.error("Failed to sync session with Supabase:", error);
      }
    };

    fetchAndSetSession();
  }, [getAccessTokenSilently, isAuthenticated, user]);

  return null; // No UI needed
};

export default AuthSync;
