import React from "react";

import { Typography, Grid, Card, CardContent, Divider } from "@mui/material";
import { Link } from "react-router-dom";
import { ProjectMetadata } from "../../../../types/ProjectMetadata";
import { formatDate } from "../../../../utils/formatDate";

export const ProjectsList: React.FC<{ projects: ProjectMetadata[] }> = ({
  projects,
}) => {
  return (
    <Grid container spacing={3}>
      {projects.map((project) => (
        <Grid item key={project.id}>
          <Link
            to={`/projects/${project.id}`}
            style={{ textDecoration: "none" }}
          >
            <Card sx={{ backgroundColor: "#fff", position: "relative" }}>
              <img
                src="/book-transparent-icon.png"
                alt="Project icon"
                style={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  width: 56,
                  height: 56,
                  zIndex: 1,
                  opacity: 1,
                  backgroundColor: "transparent",
                  pointerEvents: "none",
                }}
                onError={(e) => {
                  // Hide broken image if not found
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
              <CardContent>
                <Typography variant="h6" component="h3" gutterBottom>
                  {project.title}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.3 }}
                >
                  Created at: {formatDate(project.createdAt)}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.3 }}
                >
                  Members: {project.members.length}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.3 }}
                >
                  Calls: {project.calls.length}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.3 }}
                >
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
