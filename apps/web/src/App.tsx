import React from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import { AuthProvider } from './config/auth';
import { theme } from './theme';
import { AppRoutes } from './AppRoutes';

const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <ThemeProvider theme={theme}>
          <AppRoutes />
        </ThemeProvider>
      </Router>
    </AuthProvider>
  );
};

export default App;
