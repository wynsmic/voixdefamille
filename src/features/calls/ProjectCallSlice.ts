import { createSlice } from "@reduxjs/toolkit";
import { fetchCall, fetchProjectCalls, makeCall } from "./ProjectCallsThunk";
import { Call } from "../../types/call";

enum StatusEnum {
  INITIAL = "initial",
  LOADING = "loading",
  SUCCEEDED = "succeeded",
  FAILED = "failed",
}

interface CallState {
  calls: Call[];
  status: StatusEnum;
  error: string | null;
  activeCall: {
    id: string | null;
    stream: MediaStream | null;
    isTranscribing: boolean;
    transcript: string;
  };
}

const initialState: CallState = {
  calls: [],
  status: StatusEnum.INITIAL,
  error: null,
  activeCall: {
    id: null,
    stream: null,
    isTranscribing: false,
    transcript: '',
  },
};

const projectCallsSlice = createSlice({
  name: "projectCalls",
  initialState,
  reducers: {
    setActiveStream: (state, action) => {
      state.activeCall.stream = action.payload;
    },
    updateTranscript: (state, action) => {
      state.activeCall.transcript = action.payload;
    },
    setTranscribing: (state, action) => {
      state.activeCall.isTranscribing = action.payload;
    },
    resetActiveCall: (state) => {
      state.activeCall = initialState.activeCall;
    }
  },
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
        state.error = action.error.message ?? "Unknown error";
      })
      .addCase(makeCall.fulfilled, (state, action) => {
        state.status = StatusEnum.SUCCEEDED;

        state.calls = [action.payload.data].concat(state.calls ?? []);
      })
      .addCase(makeCall.rejected, (state, action) => {
        state.status = StatusEnum.FAILED;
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

export const { 
  setActiveStream, 
  updateTranscript, 
  setTranscribing, 
  resetActiveCall 
} = projectCallsSlice.actions;

export default projectCallsSlice.reducer;
