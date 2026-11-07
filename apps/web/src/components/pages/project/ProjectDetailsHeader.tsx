import { useState } from 'react';
import { Box, Button, IconButton, Popover, Typography } from '@mui/material';
import MoreVert from '@mui/icons-material/MoreVert';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '../../../app/store';
import { EditableField } from '../../common/EditableField';
import { updateProjectDetails } from '../../../features/projects/project-details/ProjectDetailsThunk';
import { ProjectMetadata } from '../../../types/ProjectMetadata';

interface ProjectDetailsHeaderProps {
  project: ProjectMetadata;
}

export const ProjectDetailsHeader: React.FC<ProjectDetailsHeaderProps> = ({ project }) => {
  const dispatch: AppDispatch = useDispatch();

  const [projectTitle, setProjectTitle] = useState<string>(project.title);
  const { storyteller } = project;

  const handleSaveClick = () => {
    dispatch(
      updateProjectDetails({
        ...project,
        title: projectTitle,
      }),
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
    <Box sx={{ display: 'flex', flexDirection: 'column', mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
        <Box sx={{ mr: 'auto' }}>
          <Typography variant="h5">{projectTitle}</Typography>
          {storyteller && (
            <Typography variant="body2" color="text.secondary">
              {storyteller.firstname} {storyteller.lastname} · {storyteller.phone}
            </Typography>
          )}
        </Box>
        <Box sx={{ ml: 'auto' }}>
          <IconButton aria-label="project details" onClick={handleIconClick}>
            <MoreVert />
          </IconButton>
          <Popover
            open={Boolean(anchorEl)}
            anchorEl={anchorEl}
            onClose={handleIconClose}
            anchorOrigin={{
              vertical: 'bottom',
              horizontal: 'center',
            }}
            transformOrigin={{
              vertical: 'top',
              horizontal: 'center',
            }}
          >
            <Box sx={{ p: 2, minWidth: { xs: 280, sm: 400 } }}>
              <EditableField
                label="Project Name"
                value={projectTitle}
                onChange={setProjectTitle}
                sx={{ mb: 1 }}
              />
              <Button variant="contained" color="primary" sx={{ ml: 1 }} onClick={handleSaveClick}>
                Save
              </Button>
            </Box>
          </Popover>
        </Box>
      </Box>
    </Box>
  );
};
