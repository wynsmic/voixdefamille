import {
  Box,
  Typography,
  Divider,
  List,
  ListItem,
  ListItemText,
  Skeleton,
  Avatar,
} from "@mui/material";
import React from "react";
import { Link } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

const LeftPanel: React.FC = () => {
  const { user, isLoading, isAuthenticated } = useAuth0();

  return (
    <Box
      className="left-panel"
      sx={{
        display: "flex",
        flexDirection: "column",
        p: 3,
        bgcolor: "background.paper",
        borderRight: "1px solid",
        borderColor: "divider",
        minWidth: 240,
      }}
    >
      <Box
        className="user-profile"
        sx={{ mb: 3, display: "flex", alignItems: "center", gap: 2 }}
      >
        {isLoading ? (
          <>
            <Skeleton variant="circular" width={40} height={40} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width="80%" height={20} />
              <Skeleton width="60%" height={15} />
            </Box>
          </>
        ) : isAuthenticated && user ? (
          <>
            <Avatar alt={user.name} src={user.picture} />
            <Box>
              <Typography variant="subtitle1" fontWeight="bold">
                {user.given_name || user.name}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                {user.email}
              </Typography>
            </Box>
          </>
        ) : (
          <Typography variant="body2" color="textSecondary">
            Not logged in
          </Typography>
        )}
      </Box>

      <Divider sx={{ mb: 2 }} />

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
