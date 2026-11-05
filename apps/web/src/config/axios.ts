import axios from "axios";

export const axiosAuth = axios.create({
  baseURL: process.env.REACT_APP_SERVER_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// This runs once,  right after Auth0 is initialized
export const setupAxiosInterceptors = (getAccessTokenSilently) => {
  axiosAuth.interceptors.request.use(async (config) => {
    const token = await getAccessTokenSilently();
    console.log("axios token: " + token);

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  });
};
