import { createTheme } from '@mui/material';

/** Spring and paper: warm cream, sage green, terracotta; serif headings. Mobile first. */
export const publicTheme = createTheme({
  palette: {
    background: { default: '#FBF7F0', paper: '#FFFFFF' },
    primary: { main: '#3F6B4E', contrastText: '#FFFFFF' },
    secondary: { main: '#C0654A' },
    text: { primary: '#2B2A26', secondary: '#5F5B52' },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    h1: { fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 600 },
    h2: { fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 600 },
    h3: { fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
});
