import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { User } from "../../../types/user";
import { Auth0SupabaseClient } from "../../../supabase.client";
import { ProjectMember } from "../../../types/Member";

export const fetchProjects = createAsyncThunk(
  "projects/fetchProjects",
  async () => {
    try {
      const supabaseClient = Auth0SupabaseClient.getInstance().getClient();
      const { data, error } = await supabaseClient.from("Project").select(
        `
          id,
          title,
          createdAt,
          members:ProjectMember (
            id,
            role,
            invitationStatus,
            user:User (
              id,
              name,
              email
            )
          ),
          calls: Call (
            id,
            createdAt
          ),
          chapters: Chapter (
           id
        )
        `
      );

      if (error) {
        throw error;
      }

      return { status: "OK ", data };
    } catch (error) {
      console.error("Error fetching projects:", error);
      throw error;
    }
  }
);

const addProjectApi = async (data: {
  title: string;
  members: [ProjectMember];
}) => {
  const response = await axios.post(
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
  async (project: { title: string; members: [ProjectMember] }, thunkAPI) => {
    try {
      return await addProjectApi(project);
    } catch (error: any) {
      return thunkAPI.rejectWithValue({
        error: error?.message ?? "Unknow error",
      });
    }
  }
);
