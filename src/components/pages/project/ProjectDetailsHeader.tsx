import { useEffect, useState } from "react";
import { Box, Button, IconButton, Popover, Typography } from "@mui/material";
import MoreVert from "@mui/icons-material/MoreVert";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../../../app/store";
import { EditableField } from "../../common/EditableField";
import { updateProjectDetails } from "../../../features/projects/project-details/ProjectDetailsThunk";
import { ProjectMetadata } from "../../../types/ProjectMetadata";
import { User } from "../../../types/user";

interface ProjectDetailsHeaderProps {
  project: ProjectMetadata;
}

const findInterviewee = (project) => {
  if (!project) {
    return null;
  }
  const interviewee = project.members.find(
    (member) => member.role === "INTERVIEWEE"
  );
  if (interviewee) {
    return interviewee.user;
  } else {
    return null;
  }
};

export const ProjectDetailsHeader: React.FC<ProjectDetailsHeaderProps> = ({
  project,
}) => {
  const dispatch: AppDispatch = useDispatch();

  const [projectTitle, setProjectTitle] = useState<string>(project.title);
  const [interviewee, setInterviewee] = useState<User | null>(
    findInterviewee(project)
  );

  const handleSaveClick = () => {
    dispatch(
      updateProjectDetails({
        ...project,
        id: project.id,
        members: project.members.map((member) => {
          if (member.role === "INTERVIEWEE") {
            return {
              ...member,
              user: interviewee,
            };
          }
          return member;
        }),
        title: projectTitle,
      })
    );
    setAnchorEl(null);
  };
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleIconClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleIconClose = () => {
    setAnchorEl(null);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", mb: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
        <Typography variant="h5" sx={{ mr: "auto" }}>
          {projectTitle}
        </Typography>
        <Box sx={{ ml: "auto" }}>
          <IconButton aria-label="project details" onClick={handleIconClick}>
            <MoreVert />
          </IconButton>
          <Popover
            open={Boolean(anchorEl)}
            anchorEl={anchorEl}
            onClose={handleIconClose}
            anchorOrigin={{
              vertical: "bottom",
              horizontal: "center",
            }}
            transformOrigin={{
              vertical: "top",
              horizontal: "center",
            }}
          >
            <Box sx={{ p: 2, minWidth: 400 }}>
              <EditableField
                label="Project Name"
                value={projectTitle}
                onChange={setProjectTitle}
                sx={{ mb: 1 }}
              />
              <EditableField
                label="First Name"
                value={interviewee.firstname}
                onChange={(newValue) =>
                  setInterviewee({ ...interviewee, firstname: newValue })
                } // updated the model prisma apres avoir mis lowercase, puis updater le front
                sx={{ mb: 1 }}
              />
              <EditableField
                label="Last Name"
                value={interviewee.lastname}
                onChange={(newValue) =>
                  setInterviewee({ ...interviewee, lastname: newValue })
                }
                sx={{ mb: 1 }}
              />
              <EditableField
                label="Mobile"
                value={interviewee.phone}
                onChange={(newValue) =>
                  setInterviewee({ ...interviewee, phone: newValue })
                }
                sx={{ mb: 1 }}
              />
              <Button
                variant="contained"
                color="primary"
                sx={{ ml: 1 }}
                onClick={handleSaveClick}
              >
                Save
              </Button>
            </Box>
          </Popover>
        </Box>
      </Box>
    </Box>
  );
};
