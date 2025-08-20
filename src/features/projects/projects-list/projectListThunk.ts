import { createAsyncThunk } from "@reduxjs/toolkit";
import { User } from "../../../types/user";
import { axiosAuth } from "../../../config/axios";
import { ProjectMetadata } from "../../../types/ProjectMetadata";

export const fetchProjects = createAsyncThunk(
  "projects/fetchProjects",
  async () => {
    try {
      const response = await axiosAuth.get<ProjectMetadata[]>(
        `${process.env.REACT_APP_SERVER_URL}/projects`
      );

      return { status: "OK ", data: response.data };
    } catch (error) {
      console.error("Error fetching projects:", error);
      throw error;
    }
  }
);

const addProjectApi = async (data: { title: string; interviewee: User }) => {
  const response = await axiosAuth.post(
    `${process.env.REACT_APP_SERVER_URL}/projects`,
    data,
    {
      headers: {
        "Content-Type": "application/json",
      },
    }
  );
  return response.data;
};

export type AddedUserType = Omit<User, "id" | "email">;
export const addProject = createAsyncThunk(
  "projects/addProject",
  async (project: { title: string; interviewee: User }, thunkAPI) => {
    try {
      return await addProjectApi(project);
    } catch (error: any) {
      return thunkAPI.rejectWithValue({
        error: error?.message ?? "Unknow error",
      });
    }
  }
);
