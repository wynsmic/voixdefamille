import React from "react";

import { Container } from "@mui/material";

//import { ProjectsList } from "./components/Ride";
import ProjectListPage from "../projects-list/ProjectListPage";

const HomePage: React.FC = () => {
  return (
    <Container maxWidth="xl">
      <ProjectListPage />
    </Container>
  );
};

export default HomePage;
