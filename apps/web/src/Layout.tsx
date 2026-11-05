import { Box } from '@mui/material';
import LeftPanel from './components/Layout/LeftPanel';
import { Outlet, useLocation } from 'react-router-dom';

export const Layout = () => {
  const location = useLocation();
  const hideSidebar = ['/auth', '/call'].includes(location.pathname);

  return (
    <Box className="app" sx={{ display: 'flex' }}>
      {!hideSidebar && (
        <Box
          sx={{
            flex: '0 0 240px',
            minWidth: 240,
            maxWidth: 240,
            height: '100vh',
            bgcolor: 'background.default',
          }}
        >
          <LeftPanel />
        </Box>
      )}
      <Box sx={{ flex: '1 1 auto', pt: 2, pr: 2, pb: 2 }}>
        <Outlet />
      </Box>
    </Box>
  );
};
