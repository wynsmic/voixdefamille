import { useAuth } from '../../../config/auth';
import { useEffect, useState } from 'react';
import { axiosAuth } from '../../../config/axios';

export const SyncUser: React.FC = () => {
  const { user } = useAuth();
  const [isSynced, setIsSynced] = useState(false);

  useEffect(() => {
    const sync = async () => {
      try {
        await axiosAuth.post(`${import.meta.env.VITE_SERVER_URL}/auth/sync`, {
          sub: user.sub,
          email: user.email,
          firstname: user.given_name,
          lastname: user.family_name,
          phone: user.phone_number ?? '',
        });

        setIsSynced(true); // Empêche de resync plusieurs fois
      } catch (err) {
        console.error('Sync user error', err);
      }
    };

    sync();
  }, [user, isSynced]);

  return null;
};
