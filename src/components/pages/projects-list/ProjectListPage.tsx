import React, { useState } from "react";
import { useSelector, shallowEqual } from "react-redux";
import { RootState } from "../../../app/store";

import {
  Box,
  Container,
  Typography,
  Alert,
  AlertTitle,
  Button,
} from "@mui/material";
import { useDispatch } from "react-redux";
import {
  AddedUserType,
  addProject,
  fetchProjects,
} from "../../../features/projects/projects-list/projectListThunk";
import { AppDispatch } from "../../../app/store";
import { StatusEnum } from "../../../features/projects/projects-list/ProjectListTypes";
import AddProjectModal from "./components/AddProjectModal";
import { ProjectsList } from "./components/ProjectsList";
import { AddButton } from "./components/AddButton";

const ProjectListPage: React.FC = () => {
  const dispatch: AppDispatch = useDispatch();
  const { status } = useSelector((state: RootState) => state.projects);

  React.useEffect(() => {
    if (status === StatusEnum.INITIAL) {
      dispatch(fetchProjects());
    }
  }, [dispatch, status]);
  const projects = useSelector(
    (state: RootState) => state.projects.projects || [],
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

  const handleAddProject = (title: string, user: AddedUserType) => {
    dispatch(
      addProject({
        title,
        members: [
          {
            user: { ...user, id: "" },
            id: "",
            role: "INTERVIEWEE",
          },
        ],
      })
    );
    setAddProjectModalOpen(false);
  };

  return (
    <Container maxWidth="xl">
      {status === StatusEnum.LOADING && <p>Loading...</p>}
      {status === StatusEnum.FAILED ? (
        <Box my={4} textAlign="center">
          <Alert severity="error">
            <AlertTitle>Error</AlertTitle>
            Failed to fetch projects. Please check your connection and try
            again.
          </Alert>
          <Button
            variant="contained"
            color="primary"
            onClick={() => dispatch(fetchProjects())}
            sx={{ mt: 2 }}
          >
            Retry
          </Button>
        </Box>
      ) : (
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
            </Box>
          ) : (
            <Box>
              <AddButton clickHandler={handleOpenAddProjectModal} />
              <ProjectsList projects={projects} />
            </Box>
          )}
          <AddProjectModal
            open={addProjectModalOpen}
            onClose={handleCloseAddProjectModal}
            onAddProject={handleAddProject}
          />
        </Box>
      )}
    </Container>
  );
};

export default ProjectListPage;
