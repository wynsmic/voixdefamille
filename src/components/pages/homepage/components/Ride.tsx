// src/components/RideComponent.tsx
import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../../../../app/store";
import {
  listenForRideUpdates,
  loadRideData,
  purgeRideData,
  patchRide,
} from "../../../../features/ride/RideThunks";
import { Button, Typography, Box, Paper, Slider } from "@mui/material";

const RideComponent = () => {
  const dispatch = useDispatch<AppDispatch>();
  const ride = useSelector((state: RootState) => state.ride);
  const isListening = useSelector((state: RootState) => state.ride.listening);

  const [runRefresh, setRunRefresh] = useState<boolean>(false);
  const [refreshRate, setRefreshRate] = useState<number>(1);
  const [lastSentTimestamp, setLastSentTimestamp] = useState<string | null>(
    null
  );

  const [updatesSent, setUpdatesSent] = useState<number>(0);
  const [updatesReceived, setUpdatesReceived] = useState<number>(0);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const runRefreshRef = useRef<boolean>(false);
  useEffect(() => {
    if (ride?.rideData?.updatedAt) {
      setUpdatesReceived((prev) => prev + 1);
    }
  }, [ride?.rideData]);

  useEffect(() => {
    runRefreshRef.current = runRefresh;
  }, [runRefresh]);

  useEffect(() => {
    dispatch(listenForRideUpdates());
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [dispatch]);

  const handleLoadRide = async () => {
    dispatch(loadRideData());
  };

  const handlePurgeRide = async () => {
    setUpdatesReceived(0);
    setUpdatesSent(0);
    dispatch(purgeRideData());
  };

  const handleStartRefresh = () => {
    setRunRefresh(!runRefresh);
    if (!runRefresh) {
      setUpdatesReceived(0);
      setUpdatesSent(0);
    }
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      if (!runRefreshRef.current) return;

      const newTimestamp = new Date().toISOString();
      setLastSentTimestamp(newTimestamp);
      dispatch(patchRide({ updatedAt: newTimestamp }));
      setUpdatesSent((prev) => prev + 1);
    }, 1000 / refreshRate);
  };

  // Format timestamp to show only hours, minutes, seconds
  const formatTimestamp = (timestamp: string | null) => {
    if (!timestamp) return "-";
    const date = new Date(timestamp);
    return date.toLocaleTimeString(); // Format to "hh:mm:ss"
  };

  return (
    <div className="p-6 space-y-6">
      {/* Buttons */}
      <div className="space-x-4">
        <Button variant="contained" color="primary" onClick={handleLoadRide}>
          Load JSON
        </Button>
        <Button variant="contained" color="secondary" onClick={handlePurgeRide}>
          Purge JSON
        </Button>
        <Button
          variant="contained"
          color={runRefresh ? "error" : "primary"}
          onClick={handleStartRefresh}
        >
          {runRefresh ? "Stop Refresh" : "Start Refresh"}
        </Button>
      </div>

      {/* Refresh Rate Slider */}
      <div className="space-y-2">
        <Typography variant="h6">Refresh Frequency (Hz):</Typography>
        <Slider
          value={refreshRate}
          onChange={(e, newValue) => setRefreshRate(newValue as number)}
          valueLabelDisplay="auto"
          valueLabelFormat={(value) => `${value} Hz`}
          min={1}
          max={1000}
          step={1}
          sx={{
            width: "100%", // Adjust width of the slider
            cursor: "pointer", // Ensure it has a cursor indicating it's draggable
          }}
        />
      </div>

      {/* Timestamp Panels */}
      <Box
        component={Paper}
        elevation={3}
        p={2}
        borderRadius="8px"
        sx={{ backgroundColor: "#f5f5f5" }}
      >
        <Typography variant="h6">
          <strong>Last Timestamp Sent:</strong> {updatesSent} -{" "}
          {formatTimestamp(lastSentTimestamp)}
        </Typography>
      </Box>

      <Box
        component={Paper}
        elevation={3}
        p={2}
        borderRadius="8px"
        sx={{ backgroundColor: "#f5f5f5" }}
      >
        <Typography variant="h6">
          <strong>Last Timestamp Received:</strong> {updatesReceived} -{" "}
          {formatTimestamp(ride?.rideData?.ride_data?.updatedAt)}
        </Typography>
      </Box>

      {/* Display JSON Data */}
      <Box
        component={Paper}
        elevation={3}
        p={2}
        borderRadius="8px"
        sx={{ backgroundColor: "#f5f5f5" }}
      >
        <Typography variant="h6">Ride Data (JSON)</Typography>
        <pre className="whitespace-pre-wrap bg-gray-200 p-2 rounded">
          {JSON.stringify(ride, null, 2)}
        </pre>
      </Box>

      {/* Listening status */}
      {isListening && (
        <Typography variant="body1" color="success.main">
          Listening for updates...
        </Typography>
      )}
    </div>
  );
};

export default RideComponent;
