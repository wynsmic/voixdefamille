import { Box, Button } from "@mui/material";
import { CallDetails } from "./CallDetails";
import { Call } from "../../../../../types/call";
import { StatusEnum } from "../../../../../features/projects/projects-list/ProjectListTypes";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../../../../../app/store";
import { makeCall } from "../../../../../features/calls/ProjectCallsThunk";
import { CallsList } from "./CallList";

export const CallsTab: React.FC<{ calls: Call[]; callsStatus: StatusEnum, projectId: string }> = ({
  calls,
  callsStatus,
  projectId
}) => {
  const dispatch: AppDispatch = useDispatch();
  const [selectedCallIndex, setSelectedCallIdex] = useState<number>(0);
  const handleCallClick = (callId: string) => {
    const i = calls.findIndex((c, i) => c.id === callId);
    setSelectedCallIdex(i);
  };

  const handleMakeCallClick = () => {
    dispatch(makeCall(projectId));
  };

  return (
    <Box
      sx={{
        display: "flex",
        flex: "1 1 auto",
        marginTop: "20px",
        padding: "20px",
        marginRight: "40px",
        border: "1px solid #ccc",
      }}
    >
      <Box sx={{ display: "flex", flexDirection: "column" }}>
        <Button
          variant="contained"
          color="primary"
          onClick={handleMakeCallClick}
          sx={{ width: "fit-content" }}
        >
          Make Call
        </Button>
        <Box
          sx={{
            minWidth: "200px",
            borderRight: "1px solid #ccc",
            marginRight: "20px",
          }}
        >
          <CallsList
            calls={calls}
            callsStatus={callsStatus}
            handleClick={handleCallClick}
          />
        </Box>
      </Box>
      {( calls.length>selectedCallIndex) ? 
        <CallDetails call={calls[selectedCallIndex]} />
      : <div>Select a call.</div>}
    </Box>
  );
};
