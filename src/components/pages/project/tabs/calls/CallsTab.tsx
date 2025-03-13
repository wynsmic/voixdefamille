import { Box, Button, Typography } from "@mui/material";
import { CallDetails } from "./CallDetails";
import { Call } from "../../../../../types/call";
import { StatusEnum } from "../../../../../features/projects/projects-list/ProjectListTypes";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../../../../../app/store";
import {
  initializeWebRTCCall,
  endCall,
} from "../../../../../features/calls/ProjectCallsThunk";
import { CallsList } from "./CallList";

export const CallsTab: React.FC<{
  calls: Call[];
  callsStatus: StatusEnum;
  projectId: string;
}> = ({ calls, callsStatus, projectId }) => {
  const dispatch: AppDispatch = useDispatch();
  const [selectedCallIndex, setSelectedCallIdex] = useState<number>(0);
  const activeCall = useSelector(
    (state: RootState) => state.projectCalls.activeCall
  );

  const handleCallClick = (callId: string) => {
    const i = calls.findIndex((c) => c.id === callId);
    setSelectedCallIdex(i);
  };

  const handleMakeCallClick = async () => {
    try {
      await dispatch(initializeWebRTCCall(projectId)).unwrap();
    } catch (error) {
      console.error("Failed to start call:", error);
    }
  };

  const handleEndCallClick = async () => {
    try {
      await dispatch(endCall()).unwrap();
    } catch (error) {
      console.error("Failed to end call:", error);
    }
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
          color={activeCall?.isTranscribing ? "secondary" : "primary"}
          onClick={
            activeCall?.isTranscribing
              ? handleEndCallClick
              : handleMakeCallClick
          }
          sx={{ width: "fit-content" }}
        >
          {activeCall?.isTranscribing ? "End Call" : "Make Call"}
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
      {activeCall?.isTranscribing && (
        <Box sx={{ mt: 2, p: 2, bgcolor: "#f5f5f5", borderRadius: 1 }}>
          <Typography variant="subtitle1" gutterBottom>
            Live Transcription:
          </Typography>
          <Typography>
            {activeCall.transcript || "Waiting for speech..."}
          </Typography>
        </Box>
      )}
      {calls.length > selectedCallIndex ? (
        <CallDetails call={calls[selectedCallIndex]} />
      ) : (
        <div>Select a call.</div>
      )}
    </Box>
  );
};
