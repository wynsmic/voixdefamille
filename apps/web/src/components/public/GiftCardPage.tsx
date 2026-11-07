import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Container, Typography } from '@mui/material';
import { getGiftCard, type PrintableGiftCard } from '../../config/commerceApi';
import { usePageMeta } from '../../utils/usePageMeta';

/** Printable gift card (link from the e-mails). Header and footer are hidden when printing. */
export const GiftCardPage = () => {
  usePageMeta('Bon cadeau', { noindex: true, noReferrer: true });
  const { token = '' } = useParams();
  const [card, setCard] = useState<PrintableGiftCard | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    getGiftCard(token)
      .then(setCard)
      .catch(() => setMissing(true));
  }, [token]);

  if (missing) {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Alert severity="warning">Ce bon cadeau est introuvable.</Alert>
      </Container>
    );
  }
  if (!card) {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <CircularProgress aria-label="Chargement" />
      </Container>
    );
  }

  const until = new Date(card.expiresAt).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 3, sm: 6 } }}>
      <Box
        className="gift-card"
        sx={{
          border: '2px solid #3F6B4E',
          borderRadius: 4,
          p: { xs: 3, sm: 5 },
          bgcolor: '#FFFDF8',
          textAlign: 'center',
        }}
      >
        <Typography
          sx={{ letterSpacing: 4, textTransform: 'uppercase', fontSize: 13 }}
          color="primary"
        >
          Bon cadeau
        </Typography>
        <Typography variant="h1" sx={{ fontSize: { xs: 28, sm: 36 }, my: 2 }}>
          Le livre de sa vie, raconté de sa voix
        </Typography>
        <Typography sx={{ fontSize: 20 }}>Pour {card.recipientName}</Typography>
        {card.senderName && (
          <Typography color="text.secondary">De la part de {card.senderName}</Typography>
        )}
        {card.message && (
          <Typography sx={{ fontStyle: 'italic', my: 3, whiteSpace: 'pre-line' }}>
            « {card.message} »
          </Typography>
        )}
        <Typography sx={{ fontFamily: 'monospace', fontSize: 24, letterSpacing: 2, my: 2 }}>
          {card.code}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Valable jusqu’au {until} · voixdefamille.fr
        </Typography>
        {card.status === 'REDEEMED' && (
          <Alert severity="success" sx={{ mt: 2 }}>
            Ce bon cadeau a déjà été utilisé.
          </Alert>
        )}
      </Box>
      <Box sx={{ textAlign: 'center', mt: 3, '@media print': { display: 'none' } }}>
        <Button variant="contained" onClick={() => window.print()}>
          Imprimer
        </Button>
      </Box>
    </Container>
  );
};
