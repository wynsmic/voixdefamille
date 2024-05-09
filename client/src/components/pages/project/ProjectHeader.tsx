import { Project } from "../../../types/project";
import { useState } from "react";
import { Box, Button, IconButton, Popover, Typography } from "@mui/material";
import MoreVert from "@mui/icons-material/MoreVert";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../../../app/store";
import { User } from "../../../types/user";
import { EditableField } from "../../common/EditableField";
import { updateProjectDetails } from "../../../features/projects/project-details/ProjectDetailsThunk";

interface ProjectDetailsHeaderProps {
  project: Project;
}

export const ProjectDetailsHeader: React.FC<ProjectDetailsHeaderProps> = ({
  project,
}) => {
  const dispatch: AppDispatch = useDispatch();

  const [projectName, setProjectName] = useState<string>(project.name);
  const [who, setWho] = useState<User>({
    firstname: project.who.firstname,
    lastname: project.who.lastname,
    mobile: project.who.mobile,
    id: project.who.id,
  });

  const handleSaveClick = () => {
    dispatch(
      updateProjectDetails({
        ...project,
        id: project.id,
        who,
        name: projectName,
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
          {projectName}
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
                value={projectName}
                onChange={setProjectName}
                sx={{ mb: 1 }}
              />
              <EditableField
                label="First Name"
                value={who.firstname}
                onChange={(newValue) => setWho({ ...who, firstname: newValue })}
                sx={{ mb: 1 }}
              />
              <EditableField
                label="Last Name"
                value={who.lastname}
                onChange={(newValue) => setWho({ ...who, lastname: newValue })}
                sx={{ mb: 1 }}
              />
              <EditableField
                label="Mobile"
                value={who.mobile}
                onChange={(newValue) => setWho({ ...who, mobile: newValue })}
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
