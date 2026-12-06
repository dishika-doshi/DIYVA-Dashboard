// Global API client.
//
// Every request to the main backend (env.apiBaseUrl) goes through this wrapper:
//   * the Authorization header is always built from the CURRENT access token, so
//     pages that captured an old token at render time keep working;
//   * on a 401 the access token is refreshed once through the auth service and the
//     request is retried;
//   * if refresh fails the app is told the session ended (AUTH_EXPIRED_EVENT) and
//     the user is sent back to sign-in instead of seeing broken screens.
//
// It is installed once from main.jsx and only touches requests to the backend, so
// auth-service, socket and third-party calls are unaffected.

import { env } from "../Config/env";
import { refreshSession } from "./authApi";

export const TOKEN_KEY = "token";
export const AUTH_EXPIRED_EVENT = "diyva:auth-expired";
export const TOKEN_REFRESHED_EVENT = "diyva:token-refreshed";

let refreshInFlight = null;

async function refreshAccessToken() {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const data = await refreshSession();
        const token = data?.access_token;
        if (token) {
          localStorage.setItem(TOKEN_KEY, token);
          window.dispatchEvent(new CustomEvent(TOKEN_REFRESHED_EVENT, { detail: token }));
          return token;
        }
      } catch {
        /* fall through: treated as expired session */
      }
      return null;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export function installApiClient() {
  if (typeof window === "undefined" || window.__diyvaApiClientInstalled) return;
  window.__diyvaApiClientInstalled = true;

  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url || "";
    if (!env.apiBaseUrl || !url.startsWith(env.apiBaseUrl)) {
      return nativeFetch(input, init);
    }

    const withToken = (token) => {
      const headers = new Headers(init.headers || {});
      if (token) headers.set("Authorization", `Bearer ${token}`);
      return { ...init, headers };
    };

    const sentToken = localStorage.getItem(TOKEN_KEY);
    let response = await nativeFetch(input, withToken(sentToken));
    if (response.status !== 401) return response;

    // If another request already refreshed the token while this one was in flight,
    // just retry with it. Refreshing again would rotate the refresh cookie twice.
    const current = localStorage.getItem(TOKEN_KEY);
    const fresh = current && current !== sentToken ? current : await refreshAccessToken();
    if (fresh) {
      response = await nativeFetch(input, withToken(fresh));
      if (response.status !== 401) return response;
    }

    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    return response;
  };
}
