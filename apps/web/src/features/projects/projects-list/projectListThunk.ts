import { createAsyncThunk } from '@reduxjs/toolkit';
import { User } from '../../../types/user';
import { axiosAuth } from '../../../config/axios';
import { ProjectMetadata } from '../../../types/ProjectMetadata';
import { API_BASE } from '../../../config/api';

export const fetchProjects = createAsyncThunk('projects/fetchProjects', async () => {
  try {
    const response = await axiosAuth.get<ProjectMetadata[]>(`${API_BASE}/projects`);

    return { status: 'OK ', data: response.data };
  } catch (error) {
    console.error('Error fetching projects:', error);
    throw error;
  }
});

export interface NewProjectPayload {
  title: string;
  storyteller: AddedUserType;
}

const addProjectApi = async (data: NewProjectPayload) => {
  const response = await axiosAuth.post(`${API_BASE}/projects`, data, {
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return response.data;
};

export type AddedUserType = Omit<User, 'id' | 'email'>;
export const addProject = createAsyncThunk(
  'projects/addProject',
  async (project: NewProjectPayload, thunkAPI) => {
    try {
      return await addProjectApi(project);
    } catch (error: any) {
      return thunkAPI.rejectWithValue({
        error: error?.message ?? 'Unknow error',
      });
    }
  },
);
