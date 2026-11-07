import { Container, Typography } from '@mui/material';
import { CONTACT_EMAIL } from '../../config/offer';
import { usePageMeta } from '../../utils/usePageMeta';

const TITLES = {
  'mentions-legales': 'Mentions légales',
  cgv: 'Conditions générales de vente',
  confidentialite: 'Politique de confidentialité',
} as const;

export type LegalSlug = keyof typeof TITLES;

/** Legal texts are written and reviewed by a lawyer before launch (founder action G). */
export const LegalPage = ({ slug }: { slug: LegalSlug }) => {
  // Placeholders are not indexed until the reviewed texts are published.
  usePageMeta(TITLES[slug], { noindex: true });
  return (
    <Container maxWidth="md" sx={{ py: { xs: 4, sm: 8 } }}>
      <Typography variant="h1" sx={{ fontSize: { xs: 28, sm: 36 }, mb: 2 }}>
        {TITLES[slug]}
      </Typography>
      <Typography color="text.secondary">
        Ce document est en cours de relecture juridique et sera publié avant l’ouverture des
        commandes. Pour toute question : {CONTACT_EMAIL}.
      </Typography>
    </Container>
  );
};
