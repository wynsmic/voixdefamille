// app/store.ts

import { configureStore } from '@reduxjs/toolkit';
import projectListReducer from '../features/projects/projects-list/ProjectListSlice';
import projectDetailsReducer from '../features/projects/project-details/ProjectDetailsSlice';
import projectSessionsReducer from '../features/sessions/ProjectSessionsSlice';

import userReducer from '../features/user/userSlice';
import uiReducer from '../features/ui/uiSlice';

const store = configureStore({
  reducer: {
    projects: projectListReducer,
    projectDetails: projectDetailsReducer,
    projectSessions: projectSessionsReducer,
    user: userReducer,
    ui: uiReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
