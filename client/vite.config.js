import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "fs";
import path from "path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    https: {
      key: fs.readFileSync(path.resolve(__dirname, "../backend/certs/key.pem")),
      cert: fs.readFileSync(path.resolve(__dirname, "../backend/certs/cert.pem")),
    },
    port: 5173,
    host: "localhost",
    proxy: {
      "/api": {
        target: "https://localhost:5000",
        changeOrigin: true,
        secure: false, // allows self-signed certs on backend
      },
      "/uploads": {
        target: "https://localhost:5000",
        changeOrigin: true,
        secure: false,
      },
      "/socket.io": {
        target: "https://localhost:5000",
        ws: true,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
