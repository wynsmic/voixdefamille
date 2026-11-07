import { useState } from 'react';
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import LeftPanel from './components/Layout/LeftPanel';
import { Outlet, useLocation } from 'react-router-dom';

/** Family space layout: fixed side panel on desktop, top bar + drawer on phones. */
export const Layout = () => {
  const location = useLocation();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const hideSidebar = location.pathname.startsWith('/auth');

  if (hideSidebar) return <Outlet />;

  return (
    <Box className="app" sx={{ display: 'flex', minHeight: '100dvh' }}>
      {isDesktop ? (
        <Box sx={{ flex: '0 0 240px', width: 240, bgcolor: 'background.default' }}>
          <LeftPanel />
        </Box>
      ) : (
        <>
          <AppBar
            position="fixed"
            color="inherit"
            elevation={0}
            sx={{ borderBottom: '1px solid #e0e0e0' }}
          >
            <Toolbar>
              <IconButton
                edge="start"
                aria-label="Ouvrir le menu"
                onClick={() => setOpen(true)}
                sx={{ mr: 1 }}
              >
                <MenuIcon />
              </IconButton>
              <Typography variant="h6" component="span">
                Voix de Famille
              </Typography>
            </Toolbar>
          </AppBar>
          <Drawer open={open} onClose={() => setOpen(false)} onClick={() => setOpen(false)}>
            <LeftPanel />
          </Drawer>
        </>
      )}
      <Box sx={{ flex: '1 1 auto', minWidth: 0, p: 2, pt: isDesktop ? 2 : 10 }}>
        <Outlet />
      </Box>
    </Box>
  );
};
