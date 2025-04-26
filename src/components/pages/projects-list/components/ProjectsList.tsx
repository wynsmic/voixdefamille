import React from "react";

import { Typography, Grid, Card, CardContent, Divider } from "@mui/material";
import { Link } from "react-router-dom";
import { ProjectMetadata } from "../../../../types/ProjectMetadata";

export const ProjectsList: React.FC<{ projects: ProjectMetadata[] }> = ({
  projects,
}) => {
  return (
    <Grid container spacing={3}>
      {projects.map((project) => (
        <Grid item xs={12} sm={6} md={4} key={project.id}>
          <Link
            to={`/projects/${project.id}`}
            style={{ textDecoration: "none" }}
          >
            <Card sx={{ backgroundColor: "#fff" }}>
              <CardContent>
                <Typography variant="h6" component="h3" gutterBottom>
                  {project.title}
                </Typography>
                <Typography color="textSecondary">
                  Created at: {project.createdAt}
                </Typography>
                <Typography color="textSecondary">
                  Members: {project.members.length}
                </Typography>
                <Typography color="textSecondary">
                  Calls: {project.calls.length}
                </Typography>
                <Typography color="textSecondary">
                  Chapters: {project.chapters.length}
                </Typography>
              </CardContent>
              <Divider />
              {/* Add more project details or actions here */}
            </Card>
          </Link>
        </Grid>
      ))}
    </Grid>
  );
};
