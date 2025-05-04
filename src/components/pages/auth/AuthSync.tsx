import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, useState } from "react";
import { axiosAuth } from "../../../config/axios";

export const SyncUser: React.FC<{}> = ({}) => {
  const { user } = useAuth0();
  const [isSynced, setIsSynced] = useState(false);

  useEffect(() => {
    const sync = async () => {
      try {
        const response = await axiosAuth.post(
          `${process.env.REACT_APP_SERVER_URL}/auth/sync`,
          {
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              sub: user.sub,
              email: user.email,
              firstname: user.given_name,
              lastname: user.family_name,
              phone: user.phone_number ?? "",
            }),
          }
        );

        console.log("User synced:", response.data);

        setIsSynced(true); // Empêche de resync plusieurs fois
      } catch (err) {
        console.error("Sync user error", err);
      }
    };

    sync();
  }, [user, isSynced]);

  return null;
};
