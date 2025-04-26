import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, useState } from "react";

export const SyncUser: React.FC<{ accessToken: string }> = ({
  accessToken,
}) => {
  const { user } = useAuth0();
  const [isSynced, setIsSynced] = useState(false);

  useEffect(() => {
    const sync = async () => {
      try {
        const response = await fetch(
          `${process.env.REACT_APP_SERVER_URL}/auth/sync`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              sub: user.sub,
              email: user.email,
              firstname: user.given_name,
              lastname: user.family_name,
            }),
          }
        );

        if (!response.ok) {
          console.error("Failed to sync user", await response.text());
          return;
        }

        const data = await response.json();
        console.log("User synced:", data);

        setIsSynced(true); // Empêche de resync plusieurs fois
      } catch (err) {
        console.error("Sync user error", err);
      }
    };

    sync();
  }, [user, isSynced]);

  return null;
};
