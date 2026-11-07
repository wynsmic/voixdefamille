import { createSlice } from '@reduxjs/toolkit';
import { fetchCall, fetchProjectCalls } from './ProjectCallsThunk';
import { Call } from '../../types/call';

enum StatusEnum {
  INITIAL = 'initial',
  LOADING = 'loading',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
}

interface CallState {
  calls: Call[];
  status: StatusEnum;
  error: string | null;
}

const initialState: CallState = {
  calls: [],
  status: StatusEnum.INITIAL,
  error: null,
};

const projectCallsSlice = createSlice({
  name: 'projectCalls',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjectCalls.pending, (state) => {
        state.status = StatusEnum.LOADING;
      })
      .addCase(fetchProjectCalls.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;
        state.calls = action.payload ?? [];
      })
      .addCase(fetchProjectCalls.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
        state.error = action.error.message ?? 'Unknown error';
      })
      .addCase(fetchCall.pending, (state, action) => {
        const calls: Call[] = state.calls.map((c) => {
          if (c.id === action.meta.arg) {
            return {
              ...c,
              transcription: { status: StatusEnum.LOADING },
            };
          } else return c;
        });
        state.calls = [...calls];
      })
      .addCase(fetchCall.fulfilled, (state, action) => {
        const calls: Call[] = state.calls.map((c) => {
          if (c.id === action.meta.arg) {
            return {
              ...action.payload.call,
              transcription: {
                status: StatusEnum.SUCCEEDED,
                text: action.payload.call.transcription?.text,
              },
            };
          } else return c;
        });
        state.calls = [...calls];
      })
      .addCase(fetchCall.rejected, (state, action) => {
        const calls: Call[] = state.calls.map((c) => {
          if (c.id === action.meta.arg) {
            return {
              ...c,
              transcription: { status: StatusEnum.FAILED },
            };
          } else return c;
        });
        state.calls = [...calls];
      });
  },
});

export default projectCallsSlice.reducer;
