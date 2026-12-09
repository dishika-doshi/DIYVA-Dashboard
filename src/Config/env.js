// Engineering screens run against the in-browser mock service until live APIs
// are intentionally reintroduced.
export const TEST_MODE = import.meta.env.MODE === "test";
const clean = (value) => (value || "").trim().replace(/\/+$/, "");
export const MOCK_MODE = !TEST_MODE;

export const env = {
  apiBaseUrl: TEST_MODE ? clean(import.meta.env.VITE_API_BASE_URL) || "/api/v1" : "/api/v1",
  authBaseUrl: TEST_MODE ? clean(import.meta.env.VITE_AUTH_API_BASE_URL) : "",
  socketUrl: TEST_MODE ? clean(import.meta.env.VITE_SOCKET_URL) : "",
  fileServerUrl: TEST_MODE ? (import.meta.env.VITE_FILE_SERVER_URL || "").trim() : "",
  // DIY Wind API (FastAPI). In dev, an HTTP LAN backend is reached through Vite's same-origin proxy
  // so HTTPS dev tunnels do not block the request as mixed content.
  windApiUrl: import.meta.env.DEV && clean(import.meta.env.VITE_WIND_API_URL).startsWith("http://192.168.31.64:8000")
    ? "/engineering-api"
    : clean(import.meta.env.VITE_WIND_API_URL),
  windApiToken: (import.meta.env.VITE_WIND_API_TOKEN || "").trim(),
  googleClientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim(),
};

export const missingEnv = [];
export const unsafeEnv = [];
