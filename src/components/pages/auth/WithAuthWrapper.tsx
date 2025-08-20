import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { CircularProgress, Box } from "@mui/material";
import { setupAxiosInterceptors } from "../../../config/axios";

export const WithAuthWrapper: React.FC<{
  children: () => JSX.Element;
}> = ({ children }) => {
  const [loading, setLoading] = useState(true);

  const { isAuthenticated, getAccessTokenSilently } = useAuth0();

  useEffect(() => {
    if (isAuthenticated) {
      const setup = async () => {
        //axios
        setupAxiosInterceptors(getAccessTokenSilently);

        setLoading(false);
      };
      setup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
