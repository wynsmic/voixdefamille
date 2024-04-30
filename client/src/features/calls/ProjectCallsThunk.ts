import axios from "axios";
import { createAsyncThunk } from "@reduxjs/toolkit";

export const makeCall = createAsyncThunk(
  "calls/makeCall",
  async (projectId: string, thunkAPI) => {
    try {
      const response = await axios.post(`${process.env.REACT_APP_SERVER_URL}/calls/make-call`, {
        project_id: projectId,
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
      const response = await axios.get(`${process.env.REACT_APP_SERVER_URL}/calls`, {params:{projectId}})
      return response.data;
    } catch (error: any) {
      return thunkAPI.rejectWithValue(error.message);
    }
  }
);
