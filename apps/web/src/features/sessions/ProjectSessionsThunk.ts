import { createAsyncThunk } from '@reduxjs/toolkit';
import { axiosAuth } from '../../config/axios';
import { Session } from '../../types/session';

export const fetchProjectSessions = createAsyncThunk(
  'sessions/listForProject',
  async (projectId: string, thunkAPI) => {
    try {
      const response = await axiosAuth.get<Session[]>(
        `${import.meta.env.VITE_SERVER_URL}/projects/${projectId}/sessions`,
      );
      return response.data;
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message);
    }
  },
);

export const fetchSession = createAsyncThunk(
  'sessions/getOne',
  async (sessionId: string, thunkAPI) => {
    try {
      const response = await axiosAuth.get<Session>(
        `${import.meta.env.VITE_SERVER_URL}/sessions/${sessionId}`,
      );
      return response.data;
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message);
    }
  },
);
