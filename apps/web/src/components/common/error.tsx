import { Typography } from '@mui/material';

export const ErrorComponent: React.FC<{ message?: string }> = ({ message }) => {
  return (
    <Typography variant="h6" gutterBottom>
      {message ?? 'An error was encountered'}
    </Typography>
  );
};
