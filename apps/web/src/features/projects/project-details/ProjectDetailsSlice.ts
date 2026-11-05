import { createSlice } from "@reduxjs/toolkit";

import {
  fetchProjectDetails,
  updateProjectDetails,
} from "./ProjectDetailsThunk";
import { ProjectMetadata } from "../../../types/ProjectMetadata";

enum StatusEnum {
  INITIAL = "initial",
  LOADING = "loading",
  SUCCEEDED = "succeeded",
  FAILED = "failed",
}

const initialState: {
  data: ProjectMetadata | null;
  status: StatusEnum;
  error: string | null;
} = {
  data: null,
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
        state.data = action.payload;
        console.log(action.payload);
      })
      .addCase(fetchProjectDetails.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? "Unknown error";
      })

      .addCase(updateProjectDetails.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;
        state.data = action.payload;
      })
      .addCase(updateProjectDetails.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? "Unknown error";
      });
  },
});

export default projectSlice.reducer;
