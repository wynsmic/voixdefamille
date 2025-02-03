import React from "react";

import {
  Typography,
  Grid,
  Card,
  CardContent,
  Divider,
} from "@mui/material";
import { Link } from "react-router-dom";
import { Project } from "../../../../types/project";


export const ProjectsList: React.FC<{projects:Project[]}> = ({
    projects,
  }) => {
    return(
      <Grid container spacing={3}>
      {projects.map((project: Project) => (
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
    )
  }