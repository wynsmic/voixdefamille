import { Box } from "@mui/material";
import LeftPanel from "./components/Layout/LeftPanel";
import { useSelector } from "react-redux";
import { RootState } from "./app/store";
import { Outlet, useLocation } from "react-router-dom";

export const Layout = () => {
  const user = useSelector((state: RootState) => state.user);
  const location = useLocation();
  const hideSidebar = ["/auth", "/call"].includes(location.pathname);

  return (
    <Box className="app" sx={{ display: "flex" }}>
      {!hideSidebar && (
        <Box sx={{ flex: "0 0 240px", minWidth: 240, maxWidth: 240, height: "100vh", bgcolor: "background.default" }}>
          <LeftPanel user={user} />
        </Box>
      )}
      <Box sx={{ flex: "1 1 auto", p: 2 }}>
        <Outlet />
      </Box>
    </Box>
  );
};
