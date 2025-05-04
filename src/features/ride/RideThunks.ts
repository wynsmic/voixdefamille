import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { updateRideData } from "./RealTimeSlice";
import { Auth0SupabaseClient } from "../../config/supabase.client";

export const loadRideData = createAsyncThunk("ride/loadData", async () => {
  try {
    const response = await axios.post(
      `${process.env.REACT_APP_SERVER_URL}/ride/load`
    );
    return response.data;
  } catch (err: any) {
    throw new Error(err.response?.data?.message || "Failed to load ride data");
  }
});

export const purgeRideData = createAsyncThunk("ride/loadData", async () => {
  try {
    const response = await axios.delete(
      `${process.env.REACT_APP_SERVER_URL}/ride/clean`
    );
    return response.data;
  } catch (err: any) {
    throw new Error(err.response?.data?.message || "Failed to load ride data");
  }
});

export const listenForRideUpdates = createAsyncThunk(
  "realtime/listenForRideUpdates",
  async (_, { dispatch, rejectWithValue }) => {
    console.log("Listening for ride updates...");
    const supabaseClient = Auth0SupabaseClient.getInstance().getClient();
    const channel = supabaseClient
      .channel("realtime-ride-updates")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "Ride" },
        (payload) => {
          console.log("UPDATE event:", payload);
          dispatch(updateRideData(payload.new));
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "Ride" },
        (payload) => {
          console.log("INSERT event:", payload);
          dispatch(updateRideData(payload.new));
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "Ride" },
        (payload) => {
          console.log("DELETE event:", payload);
          dispatch(updateRideData(null));
        }
      )
      .subscribe();
  }
);

type RidePatchPayload = { updatedAt: string }; // or any structure you expect

export const patchRide = createAsyncThunk(
  "ride/patchRide",
  async (dataToPatch: RidePatchPayload, { rejectWithValue }) => {
    try {
      const response = await axios.patch(
        `${process.env.REACT_APP_SERVER_URL}/ride/patch`,
        dataToPatch
      );
      return response.data;
    } catch (err: any) {
      console.error("Failed to patch ride", err);
      return rejectWithValue(err.response?.data || err.message);
    }
  }
);
