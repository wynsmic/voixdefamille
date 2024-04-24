// app/store.ts

import { configureStore } from "@reduxjs/toolkit";
import projectReducer from "../features/projects/ProjectList/ProjectListSlice";
import userReducer from "../features/user/userSlice";

const store = configureStore({
  reducer: {
    projects: projectReducer,
    user: userReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export default store;
