import { useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { Alert, Button, CircularProgress, Container, Stack, Typography } from '@mui/material';
import { getOrderStatus } from '../../config/commerceApi';
import { usePageMeta } from '../../utils/usePageMeta';

const POLL_MS = 2_000;
const GIVE_UP_MS = 90_000;

/** Return page after payment: waits for the payment confirmation, then links the gift card. */
export const MerciPage = () => {
  // The URL carries the provider session id: keep it out of search engines and Referer headers.
  usePageMeta('Merci', { noindex: true, noReferrer: true });
  const [params] = useSearchParams();
  const orderId = params.get('commande') ?? '';
  const sessionId = params.get('session_id') ?? '';
  const [printToken, setPrintToken] = useState<string | null>(null);
  const [state, setState] = useState<'waiting' | 'paid' | 'slow' | 'cancelled' | 'error'>(
    'waiting',
  );

  useEffect(() => {
    if (!orderId || !sessionId) {
      setState('error');
      return;
    }
    const started = Date.now();
    let timer: number | undefined;
    let cancelled = false;
    const poll = async () => {
      try {
        const status = await getOrderStatus(orderId, sessionId);
        if (cancelled) return;
        if (status.status === 'PAID' && status.printToken) {
          setPrintToken(status.printToken);
          setState('paid');
          return;
        }
        if (status.status === 'CANCELLED') {
          setState('cancelled');
          return;
        }
      } catch (err) {
        if (cancelled) return;
        if ((err as { response?: { status?: number } }).response?.status === 404) {
          setState('error');
          return;
        }
        // other errors: keep polling, the confirmation may still be on its way
      }
      if (Date.now() - started > GIVE_UP_MS) setState('slow');
      else timer = window.setTimeout(() => void poll(), POLL_MS);
    };
    void poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [orderId, sessionId]);

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, sm: 8 } }}>
      <Typography variant="h1" sx={{ fontSize: { xs: 30, sm: 40 }, mb: 2 }}>
        Merci !
      </Typography>
      {state === 'waiting' && (
        <Stack direction="row" spacing={2} alignItems="center">
          <CircularProgress size={24} />
          <Typography>Nous confirmons votre paiement…</Typography>
        </Stack>
      )}
      {state === 'paid' && printToken && (
        <Stack spacing={2}>
          <Typography>
            Votre paiement est confirmé. Vous allez recevoir un e-mail avec le bon cadeau.
          </Typography>
          <Button
            variant="contained"
            size="large"
            component={RouterLink}
            to={`/bon-cadeau/${printToken}`}
          >
            Voir et imprimer le bon cadeau
          </Button>
        </Stack>
      )}
      {state === 'slow' && (
        <Alert severity="info">
          La confirmation prend un peu plus de temps que prévu. Si le paiement a abouti, vous
          recevrez le bon cadeau par e-mail.
        </Alert>
      )}
      {state === 'cancelled' && (
        <Alert severity="warning">
          Ce paiement n’a pas abouti. Vous pouvez recommencer depuis la page « Offrir ».
        </Alert>
      )}
      {state === 'error' && (
        <Alert severity="warning">Ce lien de confirmation est incomplet.</Alert>
      )}
    </Container>
  );
};
