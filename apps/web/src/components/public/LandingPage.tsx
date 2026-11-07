import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Link as RouterLink } from 'react-router-dom';
import { OFFER } from '../../config/offer';
import { usePageMeta } from '../../utils/usePageMeta';

// Draft copy: customer-facing text is validated by the founder before launch.
const STEPS = [
  {
    title: 'Vous offrez',
    text: 'En cinq minutes : son prénom, la date qui compte, quelques noms de famille et de lieux. Un bon cadeau à offrir le jour même.',
  },
  {
    title: 'Nous l’appelons',
    text: 'Une intervieweuse de notre équipe se présente, explique tout et recueille son accord. Ensuite, un rendez-vous par semaine, sur son téléphone habituel.',
  },
  {
    title: 'Il raconte',
    text: '8 à 12 conversations de 10 à 40 minutes, à son rythme. On peut sauter une semaine, et dire « ça, pas dans le livre ».',
  },
  {
    title: 'Vous suivez l’histoire',
    text: 'Chaque semaine, une courte page avec ses mots exacts, et quelques noms et dates à confirmer en un geste.',
  },
  {
    title: 'Vous recevez le livre',
    text: 'Un livre relié de 100 à 150 pages, avec vos photos de famille et des QR codes pour réécouter sa voix.',
  },
];

const FAQ = [
  {
    q: 'Faut-il un smartphone ou un ordinateur ?',
    a: 'Non. Il suffit de décrocher son téléphone, fixe ou mobile. Vous, vous suivez tout depuis votre téléphone.',
  },
  {
    q: 'Qui appelle ?',
    a: 'Une intervieweuse de notre équipe, qui se présente de votre part. Son prénom et notre numéro figurent sur la carte que nous envoyons par courrier.',
  },
  {
    q: 'Que deviennent les enregistrements ?',
    a: 'Ils ne servent qu’à son livre, et c’est la personne qui raconte qui décide de ce qui y figure. Les détails figureront dans notre politique de confidentialité.',
  },
];

export const LandingPage = () => {
  usePageMeta('Le livre de sa vie, raconté de sa voix');
  return (
    <>
      <Box sx={{ bgcolor: '#F3EADB' }}>
        <Container maxWidth="md" sx={{ py: { xs: 6, sm: 10 }, textAlign: 'center' }}>
          <Typography variant="h1" sx={{ fontSize: { xs: 34, sm: 52 }, mb: 2 }}>
            Le livre de sa vie, raconté de sa voix.
          </Typography>
          <Typography
            variant="h6"
            component="p"
            color="text.secondary"
            sx={{ mb: 4, fontWeight: 400 }}
          >
            Nous appelons votre mère, votre père, vos grands-parents. Ils racontent. Vous recevez un
            beau livre relié, avec leur voix à réécouter.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center">
            <Button component={RouterLink} to="/offrir" variant="contained" size="large">
              Offrir le livre — {OFFER.foundersPriceEuros} €
            </Button>
            <Button href="#comment" size="large" color="inherit">
              Comment ça marche
            </Button>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Prix fondateurs pour les {OFFER.foundersSeats} premières familles, ensuite{' '}
            {OFFER.priceEuros} €.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 6, sm: 8 } }} id="comment">
        <Typography variant="h2" sx={{ fontSize: { xs: 28, sm: 36 }, mb: 4, textAlign: 'center' }}>
          Comment ça marche
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(5, 1fr)' },
          }}
        >
          {STEPS.map((s, i) => (
            <Card key={s.title} variant="outlined">
              <CardContent>
                <Chip label={i + 1} color="primary" size="small" sx={{ mb: 1 }} />
                <Typography variant="h3" sx={{ fontSize: 19, mb: 1 }}>
                  {s.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {s.text}
                </Typography>
              </CardContent>
            </Card>
          ))}
        </Box>
      </Container>

      <Container maxWidth="sm" sx={{ pb: { xs: 6, sm: 8 } }}>
        <Card variant="outlined" sx={{ borderColor: 'primary.main' }}>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography variant="h2" sx={{ fontSize: 26, mb: 1 }}>
              {OFFER.name}
            </Typography>
            <Typography sx={{ fontSize: 34, fontWeight: 700 }}>
              {OFFER.foundersPriceEuros} €
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Prix fondateurs pour les {OFFER.foundersSeats} premières familles, ensuite{' '}
              {OFFER.priceEuros} €.
            </Typography>
            <Box component="ul" sx={{ pl: 2.5, color: 'text.secondary' }}>
              <li>{OFFER.interviews} avec une intervieweuse</li>
              <li>Un livre relié de {OFFER.pages}, avec vos photos</li>
              <li>Sa voix à réécouter grâce aux QR codes</li>
              <li>Exemplaire supplémentaire : {OFFER.extraCopyEuros} €</li>
            </Box>
            <Button component={RouterLink} to="/offrir" variant="contained" size="large" fullWidth>
              Offrir
            </Button>
          </CardContent>
        </Card>
      </Container>

      <Container maxWidth="md">
        <Typography variant="h2" sx={{ fontSize: { xs: 28, sm: 36 }, mb: 3, textAlign: 'center' }}>
          Vos questions
        </Typography>
        {FAQ.map((f) => (
          <Accordion
            key={f.q}
            disableGutters
            elevation={0}
            sx={{ border: '1px solid #E8E1D4', mb: 1 }}
          >
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography fontWeight={600}>{f.q}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Typography color="text.secondary">{f.a}</Typography>
            </AccordionDetails>
          </Accordion>
        ))}
      </Container>
    </>
  );
};
