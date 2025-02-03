import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { Project } from "../../../types/project";
import { User } from "../../user/userType";

export const fetchProjects = createAsyncThunk(
  "projects/fetchProjects",
  async () => {
    try {
      const response = await axios.get(
        `${process.env.REACT_APP_SERVER_URL}/projects`
      );
      return response.data as { status: "OK "; data: Project[] };
    } catch (error) {
      console.error("Error fetching projects:", error);
      throw error;
    }
  }
);

const addProjectApi = async (name: string, user: AddedUserType) => {
  const response = await axios.post(
    `${process.env.REACT_APP_SERVER_URL}/projects`,
    { name, user },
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
  async (project: { name: string; user: AddedUserType }, thunkAPI) => {
    try {
      return await addProjectApi(project.name, project.user);
    } catch (error: any) {
      return thunkAPI.rejectWithValue({
        error: error?.message ?? "Unknow error",
      });
    }
  }
);
