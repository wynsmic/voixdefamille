// App.tsx
import React from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";

import { useSelector } from "react-redux";
import { RootState } from "./app/store";
import LeftPanel from "./components/Layout/LeftPanel";
import HomePage from "./components/pages/homepage/Homepage";
import { Box, ThemeProvider, createTheme } from "@mui/material";
import { ProjectPage } from "./components/pages/project/ProjectPage";
import { borderRadius } from "@mui/system";

const theme = createTheme({
  components: {
    MuiTextField: {
      styleOverrides: {
        root: {
          "& fieldset": {
            border: "none",
            color: "black",
          },
          "& input": {
            padding: "4px",
            margin: "0px",
            border: "none",
            color: "black",
            borderRadius:'4px',
            backgroundColor: "#f4f4f4",
          },
        },
      },
    },
  },
});

const App: React.FC = () => {
  const user = useSelector((state: RootState) => state.user);

  return (
    <Router>
      <ThemeProvider theme={theme}>
        <Box className="app" sx={{ display: "flex", }}>
          <Box
            sx={{
              flex: "0 0 240px",
              minWidth: 240,
              maxWidth: 240,
              height: '100vh',
              bgcolor: "background.default",
            }}
          >
            <LeftPanel user={user} />
          </Box>
          <Box sx={{ display:'flex', flex: "1 1 auto", p: 2 }}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/projects/:id" element={<ProjectPage />} />
            </Routes>
          </Box>
        </Box>
      </ThemeProvider>
    </Router>
  );
};

export default App;
