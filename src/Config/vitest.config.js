import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup.js"],
    include: ["src/**/*.test.{js,jsx}", "scripts/**/*.test.mjs"],
    env: {
      VITE_API_BASE_URL: "http://localhost:4011/api/v1",
      VITE_AUTH_API_BASE_URL: "http://localhost:4011",
      VITE_SOCKET_URL: "http://localhost:4011",
      VITE_FILE_SERVER_URL: "http://localhost:4011/files/",
    },
  },
});
