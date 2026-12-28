import axios from "axios";

// All requests go through the Vite dev proxy (/api → https://localhost:5000)
// This avoids browser SSL errors from self-signed certs.
const api = axios.create({
  baseURL: "/",
  withCredentials: true,
});

export default api;
