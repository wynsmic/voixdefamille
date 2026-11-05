// src/features/ui/uiSlice.ts
import { createSlice } from '@reduxjs/toolkit';

interface UIState {
  selectedProjectId: string | null;
  // Add other UI-related states as needed
}

const initialState: UIState = {
  selectedProjectId: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setSelectedProjectId(state, action) {
      state.selectedProjectId = action.payload;
    }, //unused
  },
});

export const { setSelectedProjectId } = uiSlice.actions;
export default uiSlice.reducer;
