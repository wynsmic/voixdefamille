import { createTheme } from '@mui/material';

export const theme = createTheme({
  components: {
    MuiTextField: {
      styleOverrides: {
        root: {
          '& fieldset': { border: 'none', color: 'black' },
          '& input': {
            margin: '0px',
            border: 'none',
            color: 'black',
            borderRadius: '4px',
            backgroundColor: '#f4f4f4',
          },
        },
      },
    },
  },
});
