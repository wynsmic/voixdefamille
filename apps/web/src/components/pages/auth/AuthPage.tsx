import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '../../../config/auth';
import { requestMagicLink } from '../../../config/session';

type Step = 'form' | 'sending' | 'sent';

const AuthPage: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [step, setStep] = useState<Step>('form');
  const [email, setEmail] = useState('');
  const [firstTime, setFirstTime] = useState(false);
  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isLoading && isAuthenticated) return <Navigate to={from ?? '/espace'} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStep('sending');
    try {
      await requestMagicLink({
        email,
        ...(firstTime ? { firstname, lastname } : {}),
        redirectPath: from,
      });
      setStep('sent');
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      setError(
        status === 429
          ? 'Trop de demandes. Réessayez dans quelques minutes.'
          : 'Impossible d’envoyer le lien. Vérifiez l’adresse et réessayez.',
      );
      setStep('form');
    }
  };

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
      <Paper sx={{ p: { xs: 3, sm: 4 }, width: '100%', maxWidth: 420 }}>
        <Typography variant="h5" component="h1" gutterBottom>
          Voix de Famille
        </Typography>
        {step === 'sent' ? (
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              Vérifiez votre boîte mail
            </Typography>
            <Typography>
              Nous avons envoyé un lien de connexion à <strong>{email}</strong>. Il est valable 15
              minutes.
            </Typography>
            <Button variant="text" onClick={() => setStep('form')}>
              Utiliser une autre adresse
            </Button>
          </Stack>
        ) : (
          <form onSubmit={submit}>
            <Stack spacing={2}>
              <Typography color="text.secondary">
                Recevez un lien de connexion par email, sans mot de passe.
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Adresse email"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                fullWidth
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <FormControlLabel
                control={
                  <Checkbox checked={firstTime} onChange={(e) => setFirstTime(e.target.checked)} />
                }
                label="C’est ma première visite"
              />
              {firstTime && (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="Prénom"
                    autoComplete="given-name"
                    required
                    fullWidth
                    value={firstname}
                    onChange={(e) => setFirstname(e.target.value)}
                  />
                  <TextField
                    label="Nom"
                    autoComplete="family-name"
                    required
                    fullWidth
                    value={lastname}
                    onChange={(e) => setLastname(e.target.value)}
                  />
                </Stack>
              )}
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={step === 'sending'}
                startIcon={step === 'sending' ? <CircularProgress size={18} /> : undefined}
              >
                Recevoir mon lien
              </Button>
            </Stack>
          </form>
        )}
      </Paper>
    </Box>
  );
};

export default AuthPage;
