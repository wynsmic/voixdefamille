import { createSlice } from "@reduxjs/toolkit";
import { Project } from "../../../types/project";
import { fetchProjectDetails, updateProjectDetails } from "./ProjectDetailsThunk";
import { makeCall } from "../../calls/ProjectCallsThunk";

enum StatusEnum {
  INITIAL = "initial",
  LOADING = "loading",
  SUCCEEDED = "succeeded",
  FAILED = "failed",
}

const initialState: {
  project: Project | null;
  status: StatusEnum;
  error: string | null;
} = {
  project: null,
  status: StatusEnum.INITIAL,
  error: null,
};

const projectSlice = createSlice({
  name: "projectDetails",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjectDetails.pending, (state) => {
        state.status = StatusEnum.LOADING;
      })
      .addCase(fetchProjectDetails.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;
        state.project = action.payload.data;
      })
      .addCase(fetchProjectDetails.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? "Unknown error";
      })
      
      .addCase(updateProjectDetails.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;
        state.project = action.payload.data;
      })
      .addCase(updateProjectDetails.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? "Unknown error";
      })
  },
});

export default projectSlice.reducer;
