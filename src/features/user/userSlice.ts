import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { User } from "./userType";

const initialState: User = {
  id: "12",
  firstname: "Mic",
  lastname: "W",
  mobile: "+33683555022",
  email: 'w@g.com'
};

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
