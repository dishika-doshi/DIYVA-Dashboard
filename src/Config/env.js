// Single source of truth for runtime configuration.
// Values come from Vite env vars (see .env.example). Nothing here falls back to a
// personal/dev URL: if a required variable is missing the app shows a config error
// instead of silently talking to the wrong server.

const clean = (value) => (value || "").trim().replace(/\/+$/, "");

export const env = {
  /** Main application API, e.g. https://backend.example.com/api/v1 */
  apiBaseUrl: clean(import.meta.env.VITE_API_BASE_URL),
  /** Auth service origin (with or without /v1), e.g. https://auth.example.com */
  authBaseUrl: clean(import.meta.env.VITE_AUTH_API_BASE_URL),
  /** Socket.IO server for live calculation / extraction notifications */
  socketUrl: clean(import.meta.env.VITE_SOCKET_URL),
  /** Public base URL for uploaded project files (keeps trailing slash) */
  fileServerUrl: (import.meta.env.VITE_FILE_SERVER_URL || "").trim(),
  googleClientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim(),
};

const REQUIRED = {
  VITE_API_BASE_URL: env.apiBaseUrl,
  VITE_AUTH_API_BASE_URL: env.authBaseUrl,
};

export const missingEnv = Object.entries(REQUIRED)
  .filter(([, value]) => !value)
  .map(([key]) => key);
