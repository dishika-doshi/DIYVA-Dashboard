// Client for the DIYPREFAB Auth Service (OpenAPI: <auth host>/docs). One function per route.
//
// In the browser every call goes to `/auth-api/*` on our own origin, which the dev server and
// the host proxy to the Auth Service. That is required, not cosmetic: the service keeps the
// session in `SameSite=Lax` `__Host-` cookies, which browsers drop on cross-site requests.
import { env } from "../Config/env";

const TIMEOUT_MS = 20000;
export const AUTH_API_BASE = `${env.authBaseUrl}/v1`;

export class AuthApiError extends Error {
  constructor(message, { status, code, requestId, retryAfter, details } = {}) {
    super(message);
    this.name = "AuthApiError";
    this.status = status; // undefined when no response was received
    this.code = code;
    this.requestId = requestId;
    this.retryAfter = retryAfter;
    this.details = details || [];
  }
}

const messageFor = (status, code, serverMessage, retryAfter) => {
  if (code === "request_rejected") {
    return "The sign-in service doesn't accept requests from this web address. Please contact your administrator.";
  }
  if (status === 429) {
    return retryAfter
      ? `Too many attempts. Try again in ${retryAfter} seconds.`
      : "Too many attempts. Wait a moment and try again.";
  }
  if (status >= 500) return "The sign-in service is temporarily unavailable. Please try again shortly.";
  return serverMessage || `Request failed (${status}).`;
};

async function request(path, { method = "GET", body, token, csrf } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${AUTH_API_BASE}${path}`, {
      method,
      credentials: "include",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(csrf && { "X-CSRF-Token": csrf }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    throw new AuthApiError(
      controller.signal.aborted
        ? "The server is taking too long to respond. Please try again."
        : "We couldn't reach the server. Check your connection and try again.",
      { code: controller.signal.aborted ? "timeout" : "network" }
    );
  } finally {
    clearTimeout(timer);
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return data;

  const error = data?.error || {};
  const retryAfter = Number(response.headers.get("Retry-After")) || undefined;
  throw new AuthApiError(messageFor(response.status, error.code, error.message, retryAfter), {
    status: response.status,
    code: error.code,
    requestId: error.request_id || response.headers.get("X-Request-ID"),
    retryAfter,
    details: error.details,
  });
}

const post = (path, body, options) => request(path, { method: "POST", body, ...options });

// The CSRF token is tied to a cookie set by the same response, so fetch one per cookie-based call.
async function csrfToken() {
  const data = await request("/auth/csrf");
  if (!data?.csrf_token) throw new AuthApiError("The sign-in service did not return a security token.");
  return data.csrf_token;
}

/* ---------- Registration ---------- */
export const requestRegistration = (email) => post("/registrations", { email: email.trim() });
export const resendVerification = (email) => post("/registrations/resend", { email: email.trim() });
/** -> { setup_token, expires_at } */
export const verifyEmail = (token) => post("/registrations/verify", { token });
export const completeRegistration = ({ setupToken, password, displayName }) =>
  post("/registrations/complete", { setup_token: setupToken, password, display_name: displayName.trim() });

/* ---------- Session ---------- */
/** -> { status: "signed_in" | "mfa_required", access_token, expires_in, access: "full" | "onboarding" } */
export const login = async ({ email, password, rememberMe = false }) =>
  post("/auth/login", { email: email.trim(), password, remember_me: rememberMe }, { csrf: await csrfToken() });
/**
 * PROPOSED ENDPOINT: the Auth Service has no Google route yet, see DEPLOYMENT.md section 2.
 * code: the one-time code from Google's window. Answers like login().
 */
export const loginWithGoogle = async ({ code, rememberMe = false }) =>
  post("/auth/google", { code, remember_me: rememberMe }, { csrf: await csrfToken() });
/** Swaps the single-use refresh cookie for a new one. Call through authSession.renewAccessToken only. */
export const refreshSession = async () => post("/auth/refresh", undefined, { csrf: await csrfToken() });
export const logout = async () => post("/auth/logout", undefined, { csrf: await csrfToken() });

/* ---------- Password ---------- */
export const requestPasswordReset = (email) => post("/password/forgot", { email: email.trim() });
export const resetPassword = ({ token, password }) => post("/password/reset", { token, password });
/** Ends every session, including this one. */
export const changePassword = (token, { currentPassword, newPassword }) =>
  post("/password/change", { current_password: currentPassword, new_password: newPassword }, { token });

/* ---------- Profile ---------- */
export const getMe = (token) => request("/me", { token });
export const updateDisplayName = (token, displayName) =>
  request("/me", { method: "PATCH", token, body: { display_name: displayName } });

/* ---------- Organizations (the API calls them tenants) ---------- */
export const getMemberships = async (token) => (await request("/me/memberships", { token }))?.memberships || [];
/** -> { membership, permissions, owner }. 404 when the caller cannot work in this organization. */
export const selectOrganization = (token, tenantId) => post("/me/tenant-selection", { tenant_id: tenantId }, { token });
/** -> { id, name }. The caller becomes the owner. */
export const createOrganization = (token, name) => post("/tenants", { name: name.trim() }, { token });
/** Works only for the address the invitation was sent to. -> membership without a tenant name */
export const acceptInvitation = (token, invitationToken) =>
  post("/invitations/accept", { token: invitationToken }, { token });
export const inviteMember = (token, tenantId, { email, kind }) =>
  post(`/tenants/${encodeURIComponent(tenantId)}/invitations`, { email: email.trim(), kind, role_ids: [] }, { token });
/** Needs `role.read` in the organization. */
export const listRoles = async (token, tenantId) =>
  (await request(`/tenants/${encodeURIComponent(tenantId)}/roles`, { token }))?.roles || [];

/** False only when the service itself reports it is not ready or cannot be reached. */
export const isAuthServiceReady = () =>
  fetch(`${env.authBaseUrl}/health/ready`).then((r) => r.ok, () => false);
