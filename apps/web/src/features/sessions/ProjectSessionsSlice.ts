import { createSlice } from '@reduxjs/toolkit';
import { StatusEnum } from '../projects/projects-list/ProjectListTypes';
import { Session } from '../../types/session';
import { fetchProjectSessions, fetchSession } from './ProjectSessionsThunk';

interface SessionsState {
  sessions: Session[];
  status: StatusEnum;
  error: string | null;
}

const initialState: SessionsState = {
  sessions: [],
  status: StatusEnum.INITIAL,
  error: null,
};

const projectSessionsSlice = createSlice({
  name: 'projectSessions',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjectSessions.pending, (state) => {
        state.status = StatusEnum.LOADING;
      })
      .addCase(fetchProjectSessions.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;
        state.sessions = action.payload ?? [];
      })
      .addCase(fetchProjectSessions.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? 'Unknown error';
      })
      .addCase(fetchSession.fulfilled, (state, action) => {
        state.sessions = state.sessions.map((s) =>
          s.id === action.payload.id ? action.payload : s,
        );
      });
  },
});

export default projectSessionsSlice.reducer;
