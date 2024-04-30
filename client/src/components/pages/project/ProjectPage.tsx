import { useEffect, useState } from "react";
import { fetchProjectDetails } from "../../../features/projects/project-details/ProjectDetailsThunk";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../../../app/store";
import { Box, Button, Tab, Tabs, Typography } from "@mui/material";
import { useParams } from "react-router-dom";
import { CallDetails, CallsList } from "./CallDetails";
import { Call } from "../../../types/call";
import { fetchProjectCalls, makeCall } from "../../../features/calls/ProjectCallsThunk";
import { ProjectDetailsHeader } from "./ProjectDetails";

export const ProjectPage: React.FC = () => {
  const params = useParams();

  const dispatch: AppDispatch = useDispatch();
  const projectStatus = useSelector((state: RootState) => state.projectDetails.status);
  const projectDetails = useSelector(
    (state: RootState) => state.projectDetails.project
  );
  const callsStatus = useSelector((state: RootState) => state.projectCalls.status);
  const projectCalls = useSelector(
    (state: RootState) => state.projectCalls.calls
  );

  useEffect(() => {
    if (projectStatus === "initial") {
      dispatch(fetchProjectDetails(params.id ?? ""));
    }
    if (callsStatus === 'initial') {
      dispatch(fetchProjectCalls(params.id ?? ""));
    }

  }, [dispatch, params, projectStatus, callsStatus, projectDetails, projectCalls]);

  const [selectedTab, setSelectedTab] = useState<
    "calls" | "book" | "format" | "release"
  >("calls");

  const handleTabChange = (
    event: React.SyntheticEvent,
    newValue: "calls" | "book" | "format" | "release"
  ) => {
    setSelectedTab(newValue);
  };
  const [selectedCall, setSelectedCall] = useState<Call | null>(null);
  const handleCallClick = (callId: string) => {
    const call = projectCalls.find((c) => c.id === callId);
    setSelectedCall(call ?? null);
  };

  const handleMakeCallClick = () => {
    dispatch(makeCall(params.id ?? ""));
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column" }}>
      {projectStatus === "loading" && <p>Loading...</p>}
      {projectStatus === "failed" && <p>Error loading project details</p>}
      {projectStatus === "succeeded" && (
        <>
          {projectDetails && <ProjectDetailsHeader project={projectDetails} />}
          <Tabs value={selectedTab} onChange={handleTabChange}>
            <Tab label="Calls" value="calls" />
            <Tab label="Book" value="book" />
            <Tab label="Format" value="format" />
            <Tab label="Release" value="release" />
          </Tabs>
          {selectedTab === "calls" && projectDetails && (
            <Box sx={{ display: "flex" }}>
              <Button
                variant="contained"
                color="primary"
                onClick={handleMakeCallClick}
              >
                Make Call
              </Button>
              <Box sx={{ width: "200px", borderRight: "1px solid #ccc" }}>
                <CallsList
                  calls={projectCalls}
                  callsStatus={callsStatus}
                  handleClick={handleCallClick}
                />
              </Box>
              <Box sx={{ flex: 1, padding: "16px" }}>
                {selectedCall && <CallDetails call={selectedCall} />}
              </Box>
            </Box>
          )}
          {selectedTab === "book" && (
            <Box sx={{ mt: 2 }}>{/* render book content here */}</Box>
          )}
          {selectedTab === "format" && (
            <Box sx={{ mt: 2 }}>{/* render format content here */}</Box>
          )}
          {selectedTab === "release" && (
            <Box sx={{ mt: 2 }}>{/* render release content here */}</Box>
          )}
        </>
      )}
    </Box>
  );
};
