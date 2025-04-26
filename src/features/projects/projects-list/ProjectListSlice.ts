import { createSlice } from "@reduxjs/toolkit";
import { ProjectList, StatusEnum } from "./ProjectListTypes";
import { addProject, fetchProjects } from "./projectListThunk";

const initialState: ProjectList = {
  projects: [],
  status: StatusEnum.INITIAL,
  error: null,
};

const projectSlice = createSlice({
  name: "projects",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.status = StatusEnum.LOADING;
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;
        state.projects = action.payload.data.map((project: any) => ({
          ...project,
          calls: project.Call ?? [],
          chapters: project.Chapter ?? [],
        }));
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? "Unknown error";
      })
      .addCase(addProject.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;
        state.projects.push(action.payload.data);
      })
      .addCase(addProject.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? "Unknown error";
      });
  },
});

export default projectSlice.reducer;
