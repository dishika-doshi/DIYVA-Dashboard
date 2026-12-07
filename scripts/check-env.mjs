// Runs before every production build (npm run build). Stops the build when the
// configuration would ship a broken or development-only setup.
import { loadEnv } from "vite";

const env = loadEnv("production", process.cwd(), "VITE_");
const allowDev = process.env.ALLOW_DEV_AUTH_HOST === "1" || env.VITE_ALLOW_DEV_AUTH_HOST === "true";
const DEV_HOST = /(devtunnels\.ms|ngrok|loca\.lt|trycloudflare\.com|localhost|127\.0\.0\.1|\.local\b)/i;

const problems = [];
const need = (key) => {
  if (!env[key]) problems.push(`${key} is not set.`);
  return env[key];
};
const isHttps = (url) => /^https:\/\//i.test(url);

const api = need("VITE_API_BASE_URL");
const auth = need("VITE_AUTH_API_BASE_URL");
need("VITE_SOCKET_URL");

if (api && !isHttps(api)) problems.push("VITE_API_BASE_URL must use https.");
if (auth) {
  if (!isHttps(auth)) problems.push("VITE_AUTH_API_BASE_URL must use https.");
  if (DEV_HOST.test(auth) && !allowDev) {
    problems.push(
      `VITE_AUTH_API_BASE_URL points at a development host (${auth}). Use your permanent auth service URL, ` +
        "or for a staging build only, run `npm run build:staging`."
    );
  }
}
if (api && DEV_HOST.test(api) && !allowDev) problems.push(`VITE_API_BASE_URL points at a development host (${api}).`);

if (problems.length) {
  console.error("\nBuild stopped: configuration is not production-ready.\n");
  problems.forEach((p) => console.error("  - " + p));
  console.error("\nSee DEPLOYMENT.md > Configuration.\n");
  process.exit(1);
}
console.log(`Config OK  api=${api}  auth=${auth}${allowDev ? "  (dev auth host allowed)" : ""}`);
