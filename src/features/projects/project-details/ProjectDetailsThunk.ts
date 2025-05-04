import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { ProjectMetadata } from "../../../types/ProjectMetadata";
import { axiosAuth } from "../../../config/axios";

export const fetchProjectDetails = createAsyncThunk(
  "projects/fetchProjectDetails",
  async (id: string, thunkAPI) => {
    try {
      if (!id) {
        throw new Error("id is missing");
      }
      const response = await axiosAuth.get(
        `${process.env.REACT_APP_SERVER_URL}/projects/${id}`
      );
      return response.data as { status: "OK "; data: ProjectMetadata };
    } catch (error) {
      console.error("Error fetching project details:", error);
      return thunkAPI.rejectWithValue("Error fetching project details");
    }
  }
);

export const updateProjectDetails = createAsyncThunk(
  "projects/updateProjectDetails",
  async (project: ProjectMetadata, thunkAPI) => {
    try {
      if (!project) {
        throw new Error("id is missing");
      }
      const response = await axiosAuth.put(
        `${process.env.REACT_APP_SERVER_URL}/projects/${project.id}`,
        project
      );
      return response.data as { status: "OK "; data: ProjectMetadata };
    } catch (error) {
      console.error("Error updating project:", error);
      return thunkAPI.rejectWithValue("Error updating project");
    }
  }
);
