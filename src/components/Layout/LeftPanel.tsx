import {
  Box,
  Typography,
  Divider,
  List,
  ListItem,
  ListItemText,
} from "@mui/material";
import React from "react";
import { Link } from "react-router-dom";

interface LeftPanelProps {
  user: {
    id: string;
    firstname: string;
    lastname: string;
    mobile: string;
    email: string;
  };
}

const LeftPanel: React.FC<LeftPanelProps> = ({ user }) => {
  return (
    <Box
      className="left-panel"
      sx={{
        display: "flex",
        flexDirection: "column",
        p: 2,
        bgcolor: "background.default",
      }}
    >
      <Box className="user-profile" sx={{ mb: 2 }}>
        <Typography variant="h6" component="h3" gutterBottom>
          Welcome, {user.firstname}!
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Logged in as: {user.email}
        </Typography>
      </Box>
      <Divider />
      <List>
        <ListItem button component={Link} to="/">
          <ListItemText primary="Projects" />
        </ListItem>
        <ListItem button>
          <ListItemText primary="Settings" />
        </ListItem>
      </List>
    </Box>
  );
};

export default LeftPanel;
