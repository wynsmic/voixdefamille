import React from "react";

import { Container } from "@mui/material";

//import { ProjectsList } from "./components/Ride";
import RideComponent from "./components/Ride";

const HomePage: React.FC = () => {
  return (
    <Container maxWidth="xl">
      <RideComponent />
    </Container>
  );
};

export default HomePage;
