import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/properties": "http://localhost:8000",
      "/locations": "http://localhost:8000",
      "/amenities": "http://localhost:8000",
      "/auth": "http://localhost:8000",
      "/favorites": "http://localhost:8000",
      "/comparisons": "http://localhost:8000",
      "/inquiries": "http://localhost:8000",
      "/appointments": "http://localhost:8000",
      "/reports": "http://localhost:8000",
      "/dashboard": "http://localhost:8000",
      "/admin/": "http://localhost:8000",
      "/meta": "http://localhost:8000",
      "/health": "http://localhost:8000",
      "/media": "http://localhost:8000",
    },
  },
});