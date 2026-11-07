import { createAsyncThunk } from '@reduxjs/toolkit';
import { axiosAuth } from '../../config/axios';

export const fetchProjectCalls = createAsyncThunk(
  'calls/getRelatedToroject',
  async (projectId: string, thunkAPI) => {
    try {
      const response = await axiosAuth.get(`${import.meta.env.VITE_SERVER_URL}/calls`, {
        params: { projectId },
      });
      return response.data;
    } catch (error: any) {
      return thunkAPI.rejectWithValue(error.message);
    }
  },
);

export const fetchCall = createAsyncThunk('calls/getOne', async (callId: string, thunkAPI) => {
  try {
    const response = await axiosAuth.get(`${import.meta.env.VITE_SERVER_URL}/calls/${callId}`);
    return { callId, call: response.data };
  } catch (error: any) {
    return thunkAPI.rejectWithValue(error.message);
  }
});
