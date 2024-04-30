import { createSlice } from "@reduxjs/toolkit";
import { fetchProjectCalls, makeCall } from "./ProjectCallsThunk";
import { Call } from "../../types/call";

enum StatusEnum {
  INITIAL = "initial",
  LOADING = "loading",
  SUCCEEDED = "succeeded",
  FAILED = "failed",
}

const initialState: {
  calls: Call[];
  status: StatusEnum;
  error: string | null;
} = {
  calls: [],
  status: StatusEnum.INITIAL,
  error: null,
};

const projectCallsSlice = createSlice({
  name: "projectCalls",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjectCalls.pending, (state) => {
        state.status = StatusEnum.LOADING;
      })
      .addCase(fetchProjectCalls.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;
        state.calls = action.payload.data;
      })
      .addCase(fetchProjectCalls.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? "Unknown error";
      })
      .addCase(makeCall.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;

        state.calls = [action.payload.data].concat(state.calls ?? []);
      })
      .addCase(makeCall.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
      });
  },
});

export default projectCallsSlice.reducer;
