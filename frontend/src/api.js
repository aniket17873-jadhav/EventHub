import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
});

const token = window.localStorage.getItem("eventhub_token");
if (token) {
  API.defaults.headers.common.Authorization = `Bearer ${token}`;
}

API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      window.localStorage.removeItem("eventhub_token");
      delete API.defaults.headers.common.Authorization;
    }
    return Promise.reject(error);
  }
);

export default API;