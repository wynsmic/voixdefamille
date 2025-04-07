// app/store.ts

import { configureStore } from "@reduxjs/toolkit";
import projectListReducer from "../features/projects/projects-list/ProjectListSlice";
import projectDetailsReducer from "../features/projects/project-details/ProjectDetailsSlice";
import projectCallsReducer from "../features/calls/ProjectCallSlice";

import userReducer from "../features/user/userSlice";
import uiReducer from "../features/ui/uiSlice";

import realtimeReducer from "../features/ride/RealTimeSlice";

const store = configureStore({
  reducer: {
    projects: projectListReducer,
    projectDetails: projectDetailsReducer,
    projectCalls: projectCallsReducer,
    user: userReducer,
    ui: uiReducer,
    ride: realtimeReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
