import React from "react";
import { useSelector } from "react-redux";
import { RootState } from "../../app/store";
import { I_Project } from "../../types/project";
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Divider,
} from "@mui/material";
import { Link } from "react-router-dom";

const HomePage: React.FC = () => {
  const projects = useSelector((state: RootState) => state.projects.projects);

  return (
    <Container maxWidth="xl">
      <Box my={4}>
        <Typography variant="h4" component="h1" gutterBottom>
          Projects
        </Typography>
        <Grid container spacing={3}>
          {projects.map((project: I_Project) => (
            <Grid item xs={12} sm={6} md={4} key={project.id}>
              <Link
                to={`/projects/${project.id}`}
                style={{ textDecoration: "none" }}
              >
                <Card sx={{ backgroundColor: "#fff" }}>
                  <CardContent>
                    <Typography variant="h6" component="h3" gutterBottom>
                      {project.name}
                    </Typography>
                    <Typography color="textSecondary">
                      Total Record Time: {project.total_record_time}
                    </Typography>
                    <Typography color="textSecondary">
                      Reviewed: {project.hasBeenReviewed ? "Yes" : "No"}
                    </Typography>
                    <Typography color="textSecondary">
                      Issued: {project.hasBeenIssued ? "Yes" : "No"}
                    </Typography>
                    <Typography color="textSecondary">
                      Sent: {project.hasBeenSent ? "Yes" : "No"}
                    </Typography>
                  </CardContent>
                  <Divider />
                  {/* Add more project details or actions here */}
                </Card>
              </Link>
            </Grid>
          ))}
        </Grid>
      </Box>
    </Container>
  );
};

export default HomePage;
