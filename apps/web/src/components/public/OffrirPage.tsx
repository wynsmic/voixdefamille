import { Alert, Box, Button, Card, CardContent, Container, Typography } from '@mui/material';
import { CONTACT_EMAIL, OFFER } from '../../config/offer';
import { usePageMeta } from '../../utils/usePageMeta';

/** Gift purchase. Checkout is wired in the payment PRs (P7/P9/P10); until then this page says so. */
export const OffrirPage = () => {
  usePageMeta('Offrir');
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, sm: 8 } }}>
      <Typography variant="h1" sx={{ fontSize: { xs: 30, sm: 40 }, mb: 2 }}>
        Offrir le livre de sa vie
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Vous recevez tout de suite un bon cadeau à imprimer ou à envoyer. Les conversations
        commencent quand vous le souhaitez.
      </Typography>
      <Card variant="outlined">
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography variant="h2" sx={{ fontSize: 22 }}>
            {OFFER.name}
          </Typography>
          <Typography sx={{ fontSize: 30, fontWeight: 700, my: 1 }}>
            {OFFER.foundersPriceEuros} €
          </Typography>
          <Box component="ul" sx={{ pl: 2.5, color: 'text.secondary' }}>
            <li>{OFFER.interviews}</li>
            <li>Livre relié de {OFFER.pages} avec vos photos</li>
            <li>Bon cadeau imprimable, ou envoyé par e-mail à la date de votre choix</li>
          </Box>
          <Alert severity="info" sx={{ my: 2 }}>
            Les commandes ouvrent très bientôt. Écrivez-nous à {CONTACT_EMAIL} pour réserver une
            place au prix fondateurs.
          </Alert>
          <Button variant="contained" size="large" fullWidth disabled>
            Commander
          </Button>
        </CardContent>
      </Card>
    </Container>
  );
};
