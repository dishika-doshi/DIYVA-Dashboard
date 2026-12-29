export const TEST_MODE = import.meta.env.MODE === "test";
const clean = (value) => (value || "").trim().replace(/\/+$/, "");
export const MOCK_MODE = !TEST_MODE;
const configuredWindApiUrl = clean(import.meta.env.VITE_WIND_API_URL);
const configuredApiUrl = clean(import.meta.env.VITE_API_BASE_URL);
const configuredAuthUrl = clean(import.meta.env.VITE_AUTH_API_BASE_URL);
const backendOrigin = configuredApiUrl.replace(/\/api\/v1$/, "");

export const env = {
  // Main application endpoints stay on the local adapter where the Render
  // schema has no matching route. Engineering calculations use the
  // two backend origins below; sign-in uses the Auth Service.
  apiBaseUrl: TEST_MODE ? clean(import.meta.env.VITE_API_BASE_URL) || "/api/v1" : "/api/v1",
  // Auth requests go straight to the configured Auth Service so the browser's Network panel
  // shows its real URL. The service must allow the dashboard origin and support credentialed CORS.
  authBaseUrl: configuredAuthUrl || "/auth-api",
  socketUrl: TEST_MODE ? clean(import.meta.env.VITE_SOCKET_URL) : "",
  fileServerUrl: TEST_MODE ? (import.meta.env.VITE_FILE_SERVER_URL || "").trim() : "",
  // Wind has its own backend; every other engineering call (purlin/girt) uses the main one.
  windApiUrl: configuredWindApiUrl || backendOrigin,
  engineeringApiUrl: backendOrigin || configuredWindApiUrl,
  windApiToken: (import.meta.env.VITE_WIND_API_TOKEN || "").trim(),
  // Turn on once the Auth Service answers POST /v1/auth/google.
  googleSignIn: import.meta.env.VITE_GOOGLE_SIGN_IN === "true",
  googleClientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim(),
};

export const missingEnv = [];
export const unsafeEnv = [];
