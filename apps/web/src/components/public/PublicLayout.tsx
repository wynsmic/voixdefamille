import { Box, Button, Container, Link, Stack, ThemeProvider, Typography } from '@mui/material';
import CssBaseline from '@mui/material/CssBaseline';
import { useEffect } from 'react';
import { Link as RouterLink, Outlet } from 'react-router-dom';
import { rememberAttribution } from './attribution';
import { CONTACT_EMAIL } from '../../config/offer';
import { publicTheme } from './publicTheme';

export const PublicLayout = () => {
  useEffect(() => rememberAttribution(), []);
  return (
    <ThemeProvider theme={publicTheme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
        <Box
          component="header"
          sx={{
            '@media print': { display: 'none' },
            borderBottom: '1px solid #E8E1D4',
            bgcolor: 'background.default',
          }}
        >
          <Container
            maxWidth="lg"
            sx={{ py: 1.5, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
          >
            <Link
              component={RouterLink}
              to="/"
              underline="none"
              color="text.primary"
              sx={{
                fontFamily: 'Georgia, serif',
                fontSize: { xs: 20, sm: 22 },
                fontWeight: 600,
                mr: 'auto',
              }}
            >
              Voix de Famille
            </Link>
            <Button component={RouterLink} to="/espace" color="inherit" sx={{ minHeight: 44 }}>
              Mon espace
            </Button>
            <Button component={RouterLink} to="/offrir" variant="contained" sx={{ minHeight: 44 }}>
              Offrir
            </Button>
          </Container>
        </Box>
        <Box component="main" sx={{ flex: 1 }}>
          <Outlet />
        </Box>
        <Box
          component="footer"
          sx={{ '@media print': { display: 'none' }, borderTop: '1px solid #E8E1D4', py: 4, mt: 6 }}
        >
          <Container maxWidth="lg">
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 1, sm: 3 }}>
              <Link component={RouterLink} to="/mentions-legales" color="text.secondary">
                Mentions légales
              </Link>
              <Link component={RouterLink} to="/cgv" color="text.secondary">
                Conditions générales de vente
              </Link>
              <Link component={RouterLink} to="/confidentialite" color="text.secondary">
                Confidentialité
              </Link>
              <Link href={`mailto:${CONTACT_EMAIL}`} color="text.secondary">
                {CONTACT_EMAIL}
              </Link>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              © {new Date().getFullYear()} Voix de Famille
            </Typography>
          </Container>
        </Box>
      </Box>
    </ThemeProvider>
  );
};
