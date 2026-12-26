// Where the access token lives, and how it is renewed.
//
//   signed in, no organization open yet  -> sessionStorage (the main app stays switched off)
//   organization opened                  -> localStorage "token" + "tenantId"
//
// The refresh token itself is an HttpOnly cookie that JavaScript never sees.
import { refreshSession } from "./authApi";

export const TOKEN_KEY = "token";
export const AUTH_EXPIRED_EVENT = "diyva:auth-expired";
export const TOKEN_REFRESHED_EVENT = "diyva:token-refreshed";

const TENANT_ID = "tenantId";
const TENANT_NAME = "tenantName";
const EXPIRES_AT = "tokenExpiresAt";
const PENDING_TOKEN = "pendingAccessToken";
const PENDING_ACCESS = "pendingAccess";
const INVITATION = "pendingInvitation";
const LAST_USER = "lastUserId";
const RENEW_AHEAD_MS = 90_000; // access tokens last 5 minutes

const setExpiry = (seconds) => localStorage.setItem(EXPIRES_AT, String(Date.now() + (seconds || 300) * 1000));

export const getAccessToken = () => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(PENDING_TOKEN);
export const hasOpenOrganization = () => Boolean(localStorage.getItem(TOKEN_KEY) && localStorage.getItem(TENANT_ID));
export const currentOrganization = () => ({
  id: localStorage.getItem(TENANT_ID) || "",
  name: localStorage.getItem(TENANT_NAME) || "",
});

/** After a successful login: signed in, but no organization is open. */
export function startSession({ access_token, access, expires_in }) {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TENANT_ID);
  sessionStorage.setItem(PENDING_TOKEN, access_token);
  sessionStorage.setItem(PENDING_ACCESS, access || "full");
  setExpiry(expires_in);
}

export const hasFullAccess = () => (sessionStorage.getItem(PENDING_ACCESS) || "full") === "full";

/** After the Auth Service confirmed the membership: switches the main app on. */
export function openOrganization({ id, name }) {
  const token = getAccessToken();
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(TENANT_ID, id);
  localStorage.setItem(TENANT_NAME, name || "");
  sessionStorage.removeItem(PENDING_TOKEN);
  sessionStorage.removeItem(PENDING_ACCESS);
}

/** Still signed in, but this organization may no longer be used. */
export function closeOrganization() {
  const token = getAccessToken();
  if (token) sessionStorage.setItem(PENDING_TOKEN, token);
  [TOKEN_KEY, TENANT_ID, TENANT_NAME].forEach((k) => localStorage.removeItem(k));
}

/** Drops credentials only. Locally saved project work survives an expired session. */
export function clearCredentials() {
  [TOKEN_KEY, TENANT_ID, TENANT_NAME, EXPIRES_AT].forEach((k) => localStorage.removeItem(k));
  [PENDING_TOKEN, PENDING_ACCESS].forEach((k) => sessionStorage.removeItem(k));
}

/** Project work is cached in this browser. If somebody else signed in last, drop their copy. */
export function claimLocalData(userId) {
  const previous = localStorage.getItem(LAST_USER);
  localStorage.setItem(LAST_USER, userId);
  if (!previous || previous === userId) return;
  const keep = [TOKEN_KEY, TENANT_ID, TENANT_NAME, EXPIRES_AT, INVITATION, LAST_USER, "diyva-theme", "rememberedEmail"];
  Object.keys(localStorage).filter((k) => !keep.includes(k)).forEach((k) => localStorage.removeItem(k));
}

/* ---------- Invitation links opened before signing in ---------- */
export const saveInvitation = (token) => localStorage.setItem(INVITATION, token);
export const readInvitation = () => localStorage.getItem(INVITATION) || "";
export const clearInvitation = () => localStorage.removeItem(INVITATION);

/* ---------- Renewal ---------- */
let inFlight = null;

// Each refresh cookie works once, so two tabs renewing together would end the session.
const withLock = (fn) =>
  globalThis.navigator?.locks ? navigator.locks.request("diyva-auth-refresh", fn) : fn();

// With no live session cookie the service answers 400 request_rejected instead of the documented 401.
// A security token that another tab just replaced gets the same answer, so ask once more before giving up.
const wasRejected = (error) => error?.code === "request_rejected";
const refreshOrRetry = () => refreshSession().catch((error) => {
  if (wasRejected(error)) return refreshSession();
  throw error;
});

/** -> { token, ended }. `ended` only when the service refused, not on an outage. */
export function renewSession() {
  const before = getAccessToken();
  inFlight ??= withLock(async () => {
    const current = getAccessToken();
    if (current && current !== before) return { token: current, ended: false }; // another tab did it
    try {
      const data = await refreshOrRetry();
      if (!data?.access_token) return { token: null, ended: true };
      if (before && !getAccessToken()) return { token: null, ended: true }; // signed out meanwhile
      if (localStorage.getItem(TOKEN_KEY)) localStorage.setItem(TOKEN_KEY, data.access_token);
      else {
        sessionStorage.setItem(PENDING_TOKEN, data.access_token);
        sessionStorage.setItem(PENDING_ACCESS, data.access || "full");
      }
      setExpiry(data.expires_in);
      window.dispatchEvent(new CustomEvent(TOKEN_REFRESHED_EVENT, { detail: data.access_token }));
      return { token: data.access_token, ended: false };
    } catch (error) {
      return { token: null, ended: error.status === 401 || wasRejected(error), error };
    }
  }).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

export const refreshAccessToken = async () => (await renewSession()).token;

const expiresSoon = () => Number(localStorage.getItem(EXPIRES_AT) || 0) - Date.now() < RENEW_AHEAD_MS;

/** Runs `fn(token)`, renewing the token first when it is about to expire, or once after a 401. */
export async function withAccessToken(fn) {
  const renewed = async () => {
    const { token, ended, error } = await renewSession();
    if (token) return token;
    if (error && !ended) throw error;
    throw Object.assign(new Error("Your session has ended. Please sign in again."), { status: 401 });
  };
  if (!getAccessToken() || expiresSoon()) return fn(await renewed());
  try {
    return await fn(getAccessToken());
  } catch (error) {
    // invalid_credentials is a wrong password, not an expired token: retrying would count as a second attempt.
    if (error?.status !== 401 || error.code === "invalid_credentials") throw error;
    return fn(await renewed());
  }
}

/** Keeps the token fresh while the app is open. Returns a stop function. */
export function keepSessionAlive() {
  const check = async () => {
    if (!getAccessToken() || !expiresSoon()) return;
    const { ended } = await renewSession();
    if (ended) window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  };
  const timer = setInterval(check, 30_000);
  window.addEventListener("focus", check);
  return () => {
    clearInterval(timer);
    window.removeEventListener("focus", check);
  };
}
