import { Box, Typography, Divider, List, ListItem, ListItemText } from "@mui/material";
import React from "react";

interface LeftPanelProps {user:{
    id: string;
    firstname: string;
    lastname: string;
    phone: string;
    email: string;
  }}

  const LeftPanel: React.FC<LeftPanelProps> = ({ user }) => {
    return (
      <Box className="left-panel" sx={{ display: "flex", flexDirection: "column", p: 2, bgcolor: "background.default" }}>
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
          {/* Add menu items as ListItem components */}
          <ListItem button>
            <ListItemText primary="Dashboard" />
          </ListItem>
          <ListItem button>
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
