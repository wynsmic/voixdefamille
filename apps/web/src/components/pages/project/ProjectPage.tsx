import { useEffect, useState } from 'react';
import { fetchProjectDetails } from '../../../features/projects/project-details/ProjectDetailsThunk';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../app/store';
import { Box, Tab, Tabs } from '@mui/material';
import { useParams } from 'react-router-dom';
import { ProjectDetailsHeader } from './ProjectDetailsHeader';
import { SessionsTab } from './tabs/sessions/SessionsTab';
import { fetchProjectSessions } from '../../../features/sessions/ProjectSessionsThunk';
import { StatusEnum } from '../../../features/projects/projects-list/ProjectListTypes';

export const ProjectPage: React.FC = () => {
  const params = useParams();

  const dispatch: AppDispatch = useDispatch();
  const projectStatus = useSelector((state: RootState) => state.projectDetails.status);
  const projectDetails = useSelector((state: RootState) => state.projectDetails.data);
  const sessionsStatus = useSelector((state: RootState) => state.projectSessions.status);
  const sessions = useSelector((state: RootState) => state.projectSessions.sessions);

  useEffect(() => {
    if (
      projectStatus === StatusEnum.INITIAL ||
      (projectDetails?.id && params.id !== projectDetails?.id)
    ) {
      dispatch(fetchProjectDetails(params.id ?? ''));
      dispatch(fetchProjectSessions(params.id ?? ''));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, projectStatus, projectDetails?.id]);

  const [selectedTab, setSelectedTab] = useState<'sessions' | 'book' | 'format' | 'release'>(
    'sessions',
  );

  const handleTabChange = (
    event: React.SyntheticEvent,
    newValue: 'sessions' | 'book' | 'format' | 'release',
  ) => {
    setSelectedTab(newValue);
  };

  return (
    <Box sx={{ display: 'flex', flex: '1 1 auto', flexDirection: 'column', p: 2 }}>
      {projectStatus === 'loading' && <p>Loading...</p>}
      {projectStatus === 'failed' && <p>Error loading project details</p>}
      {projectStatus === 'succeeded' && (
        <>
          {projectDetails && <ProjectDetailsHeader project={projectDetails} />}
          <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
            <Tabs
              value={selectedTab}
              onChange={handleTabChange}
              sx={{
                '& .MuiTabs-flexContainer': {
                  justifyContent: 'center',
                },
              }}
            >
              <Tab label="Entretiens" value="sessions" />
              <Tab label="Book" value="book" />
              <Tab label="Format" value="format" />
              <Tab label="Release" value="release" />
            </Tabs>
          </Box>
          {selectedTab === 'sessions' && projectDetails && (
            <SessionsTab sessions={sessions} status={sessionsStatus} />
          )}
          {selectedTab === 'book' && <Box sx={{ mt: 2 }}>{/* render book content here */}</Box>}
          {selectedTab === 'format' && <Box sx={{ mt: 2 }}>{/* render format content here */}</Box>}
          {selectedTab === 'release' && (
            <Box sx={{ mt: 2 }}>{/* render release content here */}</Box>
          )}
        </>
      )}
    </Box>
  );
};
