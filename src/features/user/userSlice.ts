import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { User } from "../../types/user";

const initialState: User | null = null;

const userSlice = createSlice({
  name: "user",

  initialState,
  reducers: {
    getUser(state, action: PayloadAction<User>) {
      // mock
      state = action.payload;
    },
    // Add other reducer functions as needed
  },
});

export const { getUser } = userSlice.actions;
export default userSlice.reducer;
