import React, { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Stack } from '@mui/material';
import { useAuth } from '../../../config/auth';
import { verifyMagicLink } from '../../../config/session';

/** Landing page of the emailed link: /auth/callback#token=… */
const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { reload } = useAuth();
  const [failed, setFailed] = useState(false);
  const started = useRef(false); // StrictMode runs effects twice; a link works only once.

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    // Drop the token from the address bar and history.
    window.history.replaceState(null, '', window.location.pathname);
    if (!token) {
      setFailed(true);
      return;
    }
    verifyMagicLink(token)
      .then(async ({ redirectPath }) => {
        await reload();
        // Links issued before the public site took "/" carry "/": send them to the app.
        navigate(!redirectPath || redirectPath === '/' ? '/espace' : redirectPath, {
          replace: true,
        });
      })
      .catch(() => setFailed(true));
  }, [navigate, reload]);

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 2,
      }}
    >
      {failed ? (
        <Stack spacing={2} sx={{ maxWidth: 420 }}>
          <Alert severity="warning">
            Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.
          </Alert>
          <Button variant="contained" component={RouterLink} to="/auth">
            Recevoir un nouveau lien
          </Button>
        </Stack>
      ) : (
        <CircularProgress aria-label="Connexion en cours" />
      )}
    </Box>
  );
};

export default AuthCallbackPage;
