import React, { useState } from "react";
import { useSelector, shallowEqual } from "react-redux";
import { RootState } from "../../../app/store";

import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Divider,
  Snackbar,
  Alert,
  Button,
} from "@mui/material";
import { Link } from "react-router-dom";
import { useDispatch } from "react-redux";
import {
  AddedUserType,
  addProject,
  fetchProjects,
} from "../../../features/projects/projects-list/projectListThunk";
import { AppDispatch } from "../../../app/store";
import { StatusEnum } from "../../../features/projects/projects-list/ProjectListTypes";
import { Project } from "../../../types/project";
import AddProjectModal from "./AddProjectModal";
import AddIcon from "@mui/icons-material/Add";

const HomePage: React.FC = () => {
  const dispatch: AppDispatch = useDispatch();
  const { status, error } = useSelector((state: RootState) => state.projects);

  React.useEffect(() => {
    if (status === StatusEnum.INITIAL) {
      dispatch(fetchProjects());
    }
  }, [dispatch, status]);
  const projects = useSelector(
    (state: RootState) => state.projects.projects,
    shallowEqual
  );

  const [addProjectModalOpen, setAddProjectModalOpen] = useState(false);
  const handleOpenAddProjectModal: React.MouseEventHandler<
    HTMLButtonElement
  > = () => {
    setAddProjectModalOpen(true);
  };

  const handleCloseAddProjectModal = () => {
    setAddProjectModalOpen(false);
  };

  const handleAddProject = (name: string, user: AddedUserType) => {
    dispatch(addProject({ name, user }));
    setAddProjectModalOpen(false);
  };

  return (
    <Container maxWidth="xl">
      {status === StatusEnum.LOADING && <p>Loading...</p>}
      {status === StatusEnum.FAILED && (
        <Snackbar open={true} autoHideDuration={6000}>
          <Alert severity="error">{error}</Alert>
        </Snackbar>
      )}
      <Box my={4}>
        <Typography variant="h4" component="h1" gutterBottom>
          Projects
        </Typography>

        {projects.length === 0 ? (
          <Box>
            <Typography variant="h6" gutterBottom>
              Your project list is empty.
            </Typography>
            <AddButton clickHandler={handleOpenAddProjectModal} />

            <AddProjectModal
              open={addProjectModalOpen}
              onClose={handleCloseAddProjectModal}
              onAddProject={handleAddProject}
            />
          </Box>
        ) : (
          <Box>
            <AddButton clickHandler={handleOpenAddProjectModal} />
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
          </Box>
        )}
      </Box>
    </Container>
  );
};

export default HomePage;

const AddButton: React.FC<{
  clickHandler: React.MouseEventHandler<HTMLButtonElement>;
}> = ({ clickHandler, ...rest }) => {
  return (
    <Button
      variant="contained"
      color="primary"
      onClick={clickHandler}
      startIcon={<AddIcon />}
    >
      Add one
    </Button>
  );
};
