import { createAsyncThunk } from "@reduxjs/toolkit";
import { axiosAuth } from "../../config/axios";
import { io, Socket } from 'socket.io-client';
import { setActiveStream, setTranscribing, updateTranscript } from './ProjectCallSlice';

let socket: Socket | null = null;

export const makeCall = createAsyncThunk(
  "calls/makeCall",
  async (projectId: string, thunkAPI) => {
    try {
      const response = await axiosAuth.post(`${process.env.REACT_APP_SERVER_URL}/calls/make-call`, {
        projectId: projectId,
      });
      return response.data;
    } catch (error: any) {
      return thunkAPI.rejectWithValue(error.message);
    }
  }
);

export const fetchProjectCalls = createAsyncThunk(
  "calls/getRelatedToroject",
  async (projectId: string, thunkAPI) => {
    try {
      const response = await axiosAuth.get(`${process.env.REACT_APP_SERVER_URL}/calls`, {params:{projectId}})
      return response.data;
    } catch (error: any) {
      return thunkAPI.rejectWithValue(error.message);
    }
  }
);

export const fetchCall = createAsyncThunk(
  "calls/getOne",
  async (callId: string, thunkAPI) => {
    try {
      const response = await axiosAuth.get(`${process.env.REACT_APP_SERVER_URL}/calls/${callId}`)
      return { callId, call: response.data };
    } catch (error: any) {
      return thunkAPI.rejectWithValue(error.message);
    }
  }
);

export const initializeWebRTCCall = createAsyncThunk(
  'calls/initializeWebRTCCall',
  async (projectId: string, { dispatch }) => {
    try {
      // Initialize Socket.IO connection
      socket = io('http://localhost:3001');
      
      // Get user media stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      dispatch(setActiveStream(stream));

      // Set up WebRTC
      const peerConnection = new RTCPeerConnection();
      stream.getTracks().forEach(track => peerConnection.addTrack(track, stream));

      // Handle socket events
      socket.on('transcription', (transcript: string) => {
        dispatch(updateTranscript(transcript));
      });

      socket.emit('join-call', { projectId });
      dispatch(setTranscribing(true));

      return { success: true };
    } catch (error) {
      console.error('Failed to initialize call:', error);
      throw error;
    }
  }
);

export const endCall = createAsyncThunk(
  'calls/endCall',
  async (_, { dispatch, getState }) => {
    try {
      if (socket) {
        socket.disconnect();
        socket = null;
      }
      
      const state = getState() as any;
      const stream = state.projectCalls.activeCall.stream;
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      
      dispatch(setTranscribing(false));
      return { success: true };
    } catch (error) {
      console.error('Failed to end call:', error);
      throw error;
    }
  }
);
