import { env } from "../Config/env";

const credentialAuthUrl = (path) => {
  if (!env.windApiUrl) throw new Error("The authentication API is not configured.");
  return `${env.windApiUrl}/api/v1/auth/${path}`;
};

const readCredentialResponse = async (response) => {
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = Array.isArray(data?.detail)
      ? data.detail.map((entry) => entry?.msg).filter(Boolean).join(" ")
      : data?.detail;
    const message = data?.message || data?.error?.message || detail || `Request failed (${response.status})`;
    const error = new Error(typeof message === "string" ? message : JSON.stringify(message));
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
};

const credentialRequest = async (path, credentials) => {
  const response = await fetchWithTimeout(credentialAuthUrl(path), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ email: credentials.email.trim(), password: credentials.password }),
  });
  return readCredentialResponse(response);
};

export const signupWithAuthService = ({ email, password }) => {
  if (!email?.trim() || !password) throw new Error("Enter your email address and password.");
  return credentialRequest("signup", { email, password });
};

// Keep all auth routes on the same backend origin as wind and purlin.
const configuredBase = (env.authBaseUrl || env.windApiUrl || "").replace(/\/+$/, "");
export const AUTH_API_BASE = configuredBase
  ? (configuredBase.endsWith("/api/v1") ? configuredBase : `${configuredBase}/api/v1`)
  : "";


// fetch that gives up instead of hanging forever when the server never answers.
async function fetchWithTimeout(url, options = {}, ms = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const ngrokHeader = AUTH_API_BASE.includes("ngrok-free.app") ? { "ngrok-skip-browser-warning": "true" } : {};
    return await fetch(url, {
      ...options,
      headers: { ...ngrokHeader, ...(options.headers || {}) },
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      const timeout = new Error(
        "The server is taking too long to respond. Your account may still be getting created — wait a minute and try signing in."
      );
      timeout.name = "TimeoutError";
      throw timeout;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Handle API responses and errors.

async function readJson(response) {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const apiError = data?.error || {};

    const detail = Array.isArray(data?.detail)
      ? data.detail.map((d) => d?.msg).filter(Boolean).join(" ")
      : data?.detail;

    const message =
      apiError.message ||
      data?.message ||
      detail ||
      `Request failed (${response.status})`;

    const error = new Error(
      typeof message === "string"
        ? message
        : JSON.stringify(message)
    );

    error.status = response.status;
    error.code = apiError.code || data?.code;
    error.requestId =
      apiError.request_id ||
      response.headers.get("X-Request-ID");

    error.data = data;

    throw error;
  }

  return data;
}


// ======================================
// 1. GET /v1/auth/csrf
// ======================================

export async function getCsrfToken() {
  if (!AUTH_API_BASE) throw new Error("The authentication API is not configured.");
  const response = await fetch(`${AUTH_API_BASE}/auth/csrf`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(AUTH_API_BASE.includes("ngrok-free.app") ? { "ngrok-skip-browser-warning": "true" } : {}),
    },
  });

  const data = await readJson(response);

  if (!data?.csrf_token) {
    throw new Error("The Auth Service did not return a CSRF token.");
  }

  return data.csrf_token;
}

// ======================================
// 2. POST /v1/auth/login
// ======================================

export async function loginWithAuthService({
  email,
  password,
}) {
  if (!email || !password) {
    throw new Error("Enter your email address and password.");
  }

  const data = await credentialRequest("signin", { email, password });

  if (data?.status === "mfa_required") return data;

  const accessToken = data?.access_token || data?.accessToken || data?.token || data?.data?.access_token || data?.data?.token;
  if (!accessToken) {
    throw new Error("Login response did not contain an access token.");
  }

  return { ...data, access_token: accessToken, access: data?.access || data?.data?.access };
}

// ======================================
// 3. POST /v1/registrations
// Request registration
// ======================================

export async function requestRegistration(email) {
  if (!email || typeof email !== "string") {
    throw new Error("Enter a valid email address.");
  }

  const response = await fetch(
    `${AUTH_API_BASE}/registrations`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(AUTH_API_BASE.includes("ngrok-free.app") ? { "ngrok-skip-browser-warning": "true" } : {}),
      },
      body: JSON.stringify({
        email: email.trim(),
      }),
    }
  );

  return readJson(response);
}

// ======================================
// 4. POST /v1/registrations/resend
// Resend verification email
// ======================================

export async function resendRegistrationVerification(email) {
  if (!email || typeof email !== "string") {
    throw new Error("Enter the email address used for registration.");
  }

  const response = await fetch(
    `${AUTH_API_BASE}/registrations/resend`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(AUTH_API_BASE.includes("ngrok-free.app") ? { "ngrok-skip-browser-warning": "true" } : {}),
      },
      body: JSON.stringify({
        email: email.trim(),
      }),
    }
  );

  return readJson(response);
}

// ======================================
// 5. POST /v1/registrations/verify
// Verify email using email token
// ======================================

export async function verifyRegistrationEmail(token) {
  if (!token || typeof token !== "string") {
    throw new Error("The verification link does not contain a token.");
  }

  const response = await fetch(
    `${AUTH_API_BASE}/registrations/verify`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(AUTH_API_BASE.includes("ngrok-free.app") ? { "ngrok-skip-browser-warning": "true" } : {}),
      },
      body: JSON.stringify({
        token,
      }),
    }
  );

  const data = await readJson(response);

  if (!data?.setup_token) {
    throw new Error("Verification response did not contain a setup token.");
  }

  return data;
}

// ======================================
// 6. POST /v1/registrations/complete
// Complete registration and set password
// ======================================

export async function completeRegistration({
  setup_token,
  password,
  display_name,
}) {
  if (!setup_token || !password || !display_name?.trim()) {
    throw new Error(
      "Enter your name and password to complete registration."
    );
  }

  const response = await fetchWithTimeout(
    `${AUTH_API_BASE}/registrations/complete`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        setup_token,
        password,
        display_name: display_name.trim(),
      }),
    }
  );

  return readJson(response);
}


// ======================================
// Password reset
// ======================================

// POST /v1/password/forgot — always 202; a 30-minute link is emailed if the address can recover.
export async function requestPasswordReset(email) {
  if (!email || typeof email !== "string") {
    throw new Error("Enter a valid email address.");
  }
  const response = await fetchWithTimeout(`${AUTH_API_BASE}/password/forgot`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  });
  return readJson(response);
}

// POST /v1/password/reset — 204. Uses the emailed token once, ends every session, signs nobody in.
export async function resetPassword({ token, password }) {
  if (!token) throw new Error("This reset link is missing its token.");
  if (!password) throw new Error("Choose a new password.");
  const response = await fetchWithTimeout(`${AUTH_API_BASE}/password/reset`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ token, password }),
  });
  return readJson(response);
}

// ======================================
// Session after sign-in (cookie + CSRF)
// ======================================

// POST /v1/auth/refresh — swaps the refresh cookie for a new one and a new access token.
export async function refreshSession() {
  const csrfToken = await getCsrfToken();
  const response = await fetchWithTimeout(`${AUTH_API_BASE}/auth/refresh`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken },
  });
  return readJson(response);
}

// POST /v1/auth/logout — 204. Best effort; callers should not block on it.
export async function logoutFromAuthService() {
  const csrfToken = await getCsrfToken();
  const response = await fetchWithTimeout(`${AUTH_API_BASE}/auth/logout`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json", "X-CSRF-Token": csrfToken },
  });
  return readJson(response);
}

// ======================================
// Workspaces (tenants) — all need the access token
// ======================================

const bearer = (accessToken, json = false) => ({
  Accept: "application/json",
  Authorization: `Bearer ${accessToken}`,
  ...(json ? { "Content-Type": "application/json" } : {}),
});

// GET /v1/me/memberships — current memberships incl. suspended / pending (removed are left out).
export async function getMemberships(accessToken) {
  const response = await fetchWithTimeout(`${AUTH_API_BASE}/me/memberships`, {
    headers: bearer(accessToken),
  });
  const data = await readJson(response);
  return data?.memberships || [];
}

// POST /v1/me/tenant-selection — confirms the caller can work in this tenant right now.
export async function selectTenant(accessToken, tenantId) {
  const response = await fetchWithTimeout(`${AUTH_API_BASE}/me/tenant-selection`, {
    method: "POST",
    headers: bearer(accessToken, true),
    body: JSON.stringify({ tenant_id: tenantId }),
  });
  return readJson(response);
}

// POST /v1/tenants — 201. The caller becomes the owner.
export async function createTenant(accessToken, name) {
  if (!name?.trim()) throw new Error("Enter a workspace name.");
  const response = await fetchWithTimeout(`${AUTH_API_BASE}/tenants`, {
    method: "POST",
    headers: bearer(accessToken, true),
    body: JSON.stringify({ name: name.trim() }),
  });
  return readJson(response);
}

// POST /v1/invitations/accept — works only for the address the invitation was sent to.
export async function acceptInvitation(accessToken, token) {
  if (!token) throw new Error("Enter your invitation link or code.");
  const response = await fetchWithTimeout(`${AUTH_API_BASE}/invitations/accept`, {
    method: "POST",
    headers: bearer(accessToken, true),
    body: JSON.stringify({ token }),
  });
  return readJson(response);
}

// ======================================
// Sign-in in progress (between "Signed in" and "Open workspace")
// Kept in sessionStorage under its own keys so the main app (which watches
// localStorage "token") is not switched on until a workspace is opened.
// ======================================

const PENDING_TOKEN = "pendingAccessToken";
const PENDING_ACCESS = "pendingAccess";

export function savePendingSession({ access_token, access }) {
  try {
    sessionStorage.setItem(PENDING_TOKEN, access_token);
    sessionStorage.setItem(PENDING_ACCESS, access || "full");
  } catch {
    /* storage blocked */
  }
}

export function readPendingSession() {
  try {
    const token = sessionStorage.getItem(PENDING_TOKEN);
    if (!token) return null;
    return { access_token: token, access: sessionStorage.getItem(PENDING_ACCESS) || "full" };
  } catch {
    return null;
  }
}

export function clearPendingSession() {
  try {
    sessionStorage.removeItem(PENDING_TOKEN);
    sessionStorage.removeItem(PENDING_ACCESS);
  } catch {
    /* ignore */
  }
}
