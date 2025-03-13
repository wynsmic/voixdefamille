// components/pages/call/CallPage.tsx
import React, { useEffect } from "react";
import { useAuth0 } from "@auth0/auth0-react";

const CallPage: React.FC = () => {
  const { isAuthenticated, loginWithRedirect } = useAuth0();

  useEffect(() => {
    if (!isAuthenticated) {
      loginWithRedirect();
    }
  }, [isAuthenticated, loginWithRedirect]); // <-- Add loginWithRedirect to the dependency array

  return <div>Initializing Call...</div>;
};

export default CallPage;
