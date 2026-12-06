import { logoutFromAuthService } from "./authApi";
import { TOKEN_KEY, AUTH_EXPIRED_EVENT } from "./apiClient";

// Ends the session: tells the auth service (best effort), clears local state and
// lets App return the user to sign-in.
export async function endSession() {
  try {
    await Promise.race([
      logoutFromAuthService(),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch {
    /* logout is best effort */
  }
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.clear();
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
}
