import {
  Box,
  Typography,
  Divider,
  List,
  ListItem,
  ListItemText,
  Skeleton,
  Avatar,
  ListItemIcon,
} from "@mui/material";
import React from "react";
import { Link } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";
import Logout from "@mui/icons-material/Logout"; // Icon for better UX

const LeftPanel: React.FC = () => {
  const { user, isLoading, isAuthenticated, logout } = useAuth0();

  return (
    <Box
      className="left-panel"
      sx={{
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.paper",
        borderRight: "1px solid",
        borderColor: "divider",
        minWidth: 240,
        height: "100vh",
      }}
    >
      {/* User Profile */}
      <Box
        className="user-profile"
        sx={{ p: 3, mb: 3, display: "flex", alignItems: "center", gap: 2 }}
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

      {/* Navigation */}
      <List sx={{ px: 3 }}>
        <ListItem button component={Link} to="/">
          <ListItemText primary="Projects" />
        </ListItem>
        <ListItem button>
          <ListItemText primary="Settings" />
        </ListItem>
      </List>

      {/* Logout - stick to bottom */}
      {isAuthenticated && (
        <Box sx={{ mt: "auto", p: 3 }}>
          <Divider sx={{ mt: 2, mb: 1 }} />
          <List>
            <ListItem
              button
              onClick={() =>
                logout({
                  logoutParams: { returnTo: window.location.origin },
                })
              }
            >
              <ListItemIcon>
                <Logout fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Log out" />
            </ListItem>
          </List>
        </Box>
      )}
    </Box>
  );
};

export default LeftPanel;
