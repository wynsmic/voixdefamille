import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { listenForRideUpdates } from "./RideThunks";

interface RealtimeState {
  listening: boolean;
  rideData: any | null; // We'll store the ride data here
}

const initialState: RealtimeState = {
  listening: false,
  rideData: null, // Initially, there is no ride data
};

const realtimeSlice = createSlice({
  name: "ride",
  initialState,
  reducers: {
    updateRideData(state, action: PayloadAction<any>) {
      state.rideData = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(listenForRideUpdates.pending, (state) => {
        state.listening = true;
      })
      .addCase(listenForRideUpdates.rejected, (state) => {
        window.alert("listenForRideUpdates.rejected");
        state.listening = false;
      })
      .addCase(
        listenForRideUpdates.fulfilled,
        (state, action: PayloadAction<any>) => {
          state.listening = true;
        }
      );
  },
});
export const { updateRideData } = realtimeSlice.actions;
export default realtimeSlice.reducer;
