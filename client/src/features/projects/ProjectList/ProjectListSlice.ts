import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ProjectList } from "./ProjectListTypes";

const initialState: ProjectList = {
  projects: [
    {
      id: "a",
      name: "test-mock",
      total_record_time: 7215,
      hasBeenReviewed: false,
      hasBeenIssued: false,
      hasBeenSent: false,
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
    },
  ],
};

const projectSlice = createSlice({
  name: "projects",
  initialState,
  reducers: {
    getProjects(state, action: PayloadAction<ProjectList>) {
      state.projects = action.payload.projects;
    },
    // Add other reducer functions as needed
  },
});

export const { getProjects } = projectSlice.actions;
export default projectSlice.reducer;
