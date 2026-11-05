import { Box, Card, CardContent, Divider, Tab, Tabs, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { Call } from '../../../../../types/call';
import { useDispatch } from 'react-redux';
import { fetchCall } from '../../../../../features/calls/ProjectCallsThunk';
import { AppDispatch } from '../../../../../app/store';

export const CallDetails: React.FC<{ call: Call }> = ({ call }) => {
  const [selectedTab, setSelectedTab] = useState<'overview' | 'transcript'>('overview');
  const dispatch: AppDispatch = useDispatch();

  useEffect(() => {
    if (selectedTab === 'transcript') {
      dispatch(fetchCall(call.id));
    }
  }, [selectedTab, call.id, dispatch]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: 'overview' | 'transcript') => {
    setSelectedTab(newValue);
  };
  return (
    <Box>
      <Tabs value={selectedTab} onChange={handleTabChange}>
        <Tab label="Overview" value="overview" />
        <Tab label="Transcript" value="transcript" />
      </Tabs>
      {selectedTab === 'overview' && <CallCard call={call} />}
      {selectedTab === 'transcript' && (
        <Box sx={{ height: '60vh', overflowY: 'auto' }}>
          <Typography
            variant="body2"
            color="text.secondary"
            style={{ whiteSpace: 'pre-line', marginTop: '20px' }}
          >
            {/* Assuming transcript is a field in the callDetails object */}
            {call.transcription?.text || 'No transcript available'}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

interface CallCardProps {
  call: Call;
}

const CallCard: React.FC<CallCardProps> = ({ call }) => {
  const formatDuration = (durationInSeconds: number): string => {
    const hours = Math.floor(durationInSeconds / 3600);
    const minutes = Math.floor((durationInSeconds % 3600) / 60);
    const seconds = durationInSeconds % 60;

    const hoursStr = hours > 0 ? hours.toString().padStart(2, '0') + 'h ' : '';
    const minutesStr = minutes.toString().padStart(2, '0') + 'm ';
    const secondsStr = seconds.toString().padStart(2, '0') + 's';

    return hoursStr + minutesStr + secondsStr;
  };

  return (
    <Card
      sx={{
        marginTop: '30px',
        minWidth: '40vw',
        minHeight: '40vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <CardContent>
        <Typography variant="h6" gutterBottom>
          {call.title || 'Untitled Call'}
        </Typography>
        <Divider />
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">
            duration: {formatDuration(call.duration ?? 0)}
          </Typography>
        </Box>
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Created At: {call.createdAt ? new Date(call.createdAt).toLocaleString() : 'N/A'}
          </Typography>
        </Box>
        {call.updatedAt && (
          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Updated At: {new Date(call.updatedAt).toLocaleString()}
            </Typography>
          </Box>
        )}
        {call.deletedAt && (
          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Deleted At: {new Date(call.deletedAt).toLocaleString()}
            </Typography>
          </Box>
        )}
        {call.duration && (
          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Duration: {call.duration + ' seconds'}
            </Typography>
          </Box>
        )}
        <Box sx={{ marginTop: '12px' }}>
          <Typography variant="body2" color="text.secondary">
            Summary:
          </Typography>
          <Box
            sx={{
              border: '1px solid #e0e0e0',
              borderRadius: '4px',
              padding: '8px',
              marginTop: '8px',
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {call.summary || 'No summary available'}
            </Typography>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};
