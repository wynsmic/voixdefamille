// App.tsx
import React from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";

import { useSelector } from "react-redux";
import { RootState } from "./app/store";
import LeftPanel from "./components/Layout/LeftPanel";
import HomePage from "./components/pages/Homepage";
import ProjectPage from "./components/pages/ProjectPage";
import { Box } from "@mui/material";


const App: React.FC = () => {
  const user = useSelector((state: RootState) => state.user);

  return (
    <Router>
      <Box className="app" sx={{ display: "flex" }}>
        <Box sx={{ flex: "0 0 240px", minWidth: 240, maxWidth: 240, bgcolor: "background.default" }}>
          <LeftPanel user={user} />
        </Box>
        <Box sx={{ flex: "1 1 auto", p: 2 }}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/projects/:projectId" element={<ProjectPage />} />
          </Routes>
        </Box>
      </Box>
    </Router>
  );
};

export default App;

