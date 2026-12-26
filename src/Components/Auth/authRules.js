export const EMAIL_RE = /^\S+@\S+\.\S+$/;
export const MIN_PASSWORD = 8;
export const SIGNUP_EMAIL_KEY = "signupEmail";

/** The Auth Service answers these when an emailed token is wrong, used or expired. */
export const isDeadToken = (err) => [400, 401, 403, 404, 409, 410].includes(err?.status) && err?.code !== "request_rejected";

/** Reads #token= or ?token= from the address bar and removes it from the history entry. */
export function takeTokenFromUrl() {
  const token =
    new URLSearchParams(window.location.hash.slice(1)).get("token") ||
    new URLSearchParams(window.location.search).get("token") ||
    "";
  if (token) window.history.replaceState(window.history.state, "", window.location.pathname);
  return token;
}
