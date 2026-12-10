import { logoutFromAuthService } from "./authApi";
import { AUTH_EXPIRED_EVENT } from "./apiClient";

export function clearClientStorage() {
  try {
    localStorage.clear();
  } catch {
    /* storage unavailable */
  }
  try {
    sessionStorage.clear();
  } catch {
    /* storage unavailable */
  }
}

// Ends the session: tells the auth service (best effort), clears local state and
// lets App return the user to sign-in.
export async function endSession() {
  const logoutRequest = logoutFromAuthService().catch(() => undefined);
  clearClientStorage();
  await Promise.race([
    logoutRequest,
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
}
