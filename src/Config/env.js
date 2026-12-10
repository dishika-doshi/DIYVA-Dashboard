export const TEST_MODE = import.meta.env.MODE === "test";
const clean = (value) => (value || "").trim().replace(/\/+$/, "");
export const MOCK_MODE = !TEST_MODE;
const configuredWindApiUrl = clean(import.meta.env.VITE_WIND_API_URL);
const configuredApiUrl = clean(import.meta.env.VITE_API_BASE_URL);
const configuredAuthUrl = clean(import.meta.env.VITE_AUTH_API_BASE_URL);
const backendOrigin = configuredWindApiUrl || configuredApiUrl.replace(/\/api\/v1$/, "");

export const env = {
  // Main application endpoints stay on the local adapter where the Render
  // schema has no matching route. Engineering calculations and auth use the
  // configured backend origin below.
  apiBaseUrl: TEST_MODE ? clean(import.meta.env.VITE_API_BASE_URL) || "/api/v1" : "/api/v1",
  authBaseUrl: configuredAuthUrl || backendOrigin,
  socketUrl: TEST_MODE ? clean(import.meta.env.VITE_SOCKET_URL) : "",
  fileServerUrl: TEST_MODE ? (import.meta.env.VITE_FILE_SERVER_URL || "").trim() : "",
  // Wind, purlin and the current credential endpoints are served by the same API origin.
  windApiUrl: backendOrigin,
  windApiToken: (import.meta.env.VITE_WIND_API_TOKEN || "").trim(),
  googleClientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim(),
};

export const missingEnv = [];
export const unsafeEnv = [];
