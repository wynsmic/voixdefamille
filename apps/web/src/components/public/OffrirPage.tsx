import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  Container,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  euros,
  getCatalogue,
  readAttribution,
  startGiftCheckout,
  type Catalogue,
} from '../../config/commerceApi';
import { CONTACT_EMAIL, OFFER } from '../../config/offer';
import { usePageMeta } from '../../utils/usePageMeta';
import { newKey } from '../../utils/newKey';
import { storedAttribution } from './attribution';

// Draft copy: customer-facing text is validated by the founder before launch.

/** Current local time as a datetime-local value (minimum sending date). */
const localNow = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};

export const OffrirPage = () => {
  usePageMeta('Offrir');
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [failed, setFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per attempt: a double click never creates two orders; a failed start gets a new key.
  const [idempotencyKey, setIdempotencyKey] = useState(newKey);

  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [message, setMessage] = useState('');
  const [extraCopies, setExtraCopies] = useState(0);
  const [byEmail, setByEmail] = useState(false);
  const [sendToEmail, setSendToEmail] = useState('');
  const [sendAt, setSendAt] = useState('');

  // Back from the payment page (page restored from cache): allow a new, fresh attempt.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setSubmitting(false);
        setIdempotencyKey(newKey());
      }
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  useEffect(() => {
    getCatalogue()
      .then(setCatalogue)
      .catch(() => setFailed(true));
  }, []);

  const total = useMemo(
    () => (catalogue ? catalogue.book.priceCents + extraCopies * catalogue.extraCopyCents : 0),
    [catalogue, extraCopies],
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (byEmail && sendAt && new Date(sendAt).getTime() < Date.now()) {
      setError('La date d’envoi doit être dans le futur.');
      return;
    }
    setSubmitting(true);
    try {
      const { checkoutUrl } = await startGiftCheckout(
        {
          buyerEmail,
          buyerName: buyerName || undefined,
          recipientName,
          senderName: buyerName || undefined,
          message: message || undefined,
          extraCopies,
          ...(byEmail
            ? {
                sendToEmail,
                // datetime-local is in the buyer's time zone; send an explicit instant.
                sendAt: sendAt ? new Date(sendAt).toISOString() : undefined,
              }
            : {}),
          attribution: readAttribution(window.location.search, '') ?? storedAttribution(),
        },
        idempotencyKey,
      );
      window.location.assign(checkoutUrl);
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      // The server cancelled this attempt (or it never started): next try is a new order.
      if (status === 409 || (status ?? 500) >= 500) setIdempotencyKey(newKey());
      setError(
        status === 429
          ? 'Trop de commandes en peu de temps. Réessayez dans un moment.'
          : status === 400
            ? 'Vérifiez les informations saisies.'
            : 'Le paiement n’a pas pu démarrer. Réessayez ou écrivez-nous.',
      );
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, sm: 8 } }}>
      <Typography variant="h1" sx={{ fontSize: { xs: 30, sm: 40 }, mb: 2 }}>
        Offrir le livre de sa vie
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Vous recevez tout de suite un bon cadeau à imprimer ou à envoyer. Les conversations
        commencent quand vous le souhaitez.
      </Typography>

      {!catalogue && !failed && <CircularProgress aria-label="Chargement" />}
      {failed && (
        <Alert severity="error">Impossible de charger l’offre. Réessayez plus tard.</Alert>
      )}

      {catalogue && (
        <Card variant="outlined">
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography variant="h2" sx={{ fontSize: 22 }}>
              {OFFER.name}
            </Typography>
            <Typography sx={{ fontSize: 30, fontWeight: 700, mt: 1 }}>
              {euros(catalogue.book.priceCents)}
            </Typography>
            {catalogue.book.founders && (
              <Typography variant="body2" color="text.secondary">
                Prix fondateurs : encore {catalogue.book.foundersSeatsLeft} place
                {catalogue.book.foundersSeatsLeft > 1 ? 's' : ''}.
              </Typography>
            )}

            {!catalogue.checkoutOpen ? (
              <>
                <Alert severity="info" sx={{ my: 2 }}>
                  Les commandes ouvrent très bientôt. Écrivez-nous à {CONTACT_EMAIL} pour être
                  prévenu de l’ouverture.
                </Alert>
                <Button variant="contained" size="large" fullWidth disabled>
                  Commander
                </Button>
              </>
            ) : (
              <Box component="form" onSubmit={submit} sx={{ mt: 2 }}>
                <Stack spacing={2}>
                  <TextField
                    label="Pour qui est ce livre ?"
                    helperText="Son prénom et son nom, par exemple « Monique Le Goff »"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    inputProps={{ maxLength: 120 }}
                  />
                  <TextField
                    label="Votre prénom"
                    autoComplete="given-name"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    inputProps={{ maxLength: 120 }}
                  />
                  <TextField
                    label="Votre adresse e-mail"
                    type="email"
                    autoComplete="email"
                    required
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                  />
                  <TextField
                    label="Un mot sur le bon cadeau (facultatif)"
                    multiline
                    minRows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    inputProps={{ maxLength: 600 }}
                  />
                  <TextField
                    select
                    label="Exemplaires supplémentaires"
                    value={extraCopies}
                    onChange={(e) => setExtraCopies(Number(e.target.value))}
                    helperText={`${euros(catalogue.extraCopyCents)} l’exemplaire`}
                  >
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <MenuItem key={n} value={n}>
                        {n}
                      </MenuItem>
                    ))}
                  </TextField>
                  <FormControlLabel
                    control={
                      <Checkbox checked={byEmail} onChange={(e) => setByEmail(e.target.checked)} />
                    }
                    label="Envoyer le bon cadeau par e-mail à quelqu’un"
                  />
                  {byEmail && (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                      <TextField
                        label="Son adresse e-mail"
                        type="email"
                        required
                        fullWidth
                        value={sendToEmail}
                        onChange={(e) => setSendToEmail(e.target.value)}
                      />
                      <TextField
                        label="Le (facultatif)"
                        type="datetime-local"
                        fullWidth
                        value={sendAt}
                        onChange={(e) => setSendAt(e.target.value)}
                        InputLabelProps={{ shrink: true }}
                        inputProps={{ min: localNow() }}
                        helperText="Sinon, tout de suite"
                      />
                    </Stack>
                  )}
                  {error && <Alert severity="error">{error}</Alert>}
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={submitting}
                    startIcon={submitting ? <CircularProgress size={18} /> : undefined}
                  >
                    Payer {euros(total)}
                  </Button>
                  <Typography variant="body2" color="text.secondary">
                    Paiement sécurisé par Stripe. Vous serez redirigé vers la page de paiement.
                  </Typography>
                </Stack>
              </Box>
            )}
          </CardContent>
        </Card>
      )}
    </Container>
  );
};
