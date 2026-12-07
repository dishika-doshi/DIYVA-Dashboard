
import { env } from "../Config/env";
import { refreshSession } from "./authApi";
import { DEV_BYPASS_AUTH } from "../State/Auth";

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

          window.dispatchEvent(
            new CustomEvent(TOKEN_REFRESHED_EVENT, {
              detail: token,
            })
          );

          return token;
        }
      } catch {
        // Refresh failure is handled as an expired session.
      }

      return null;
    })().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

export function installApiClient() {
  if (
    typeof window === "undefined" ||
    window.__diyvaApiClientInstalled
  ) {
    return;
  }

  window.__diyvaApiClientInstalled = true;

  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input, init = {}) => {
    const url =
      typeof input === "string"
        ? input
        : input?.url || "";

    // Only intercept requests to the main backend.
    if (!env.apiBaseUrl || !url.startsWith(env.apiBaseUrl)) {
      return nativeFetch(input, init);
    }

    // Bypass mode: do not refresh tokens or trigger login redirects.
    // Remove mock/old Authorization headers from main backend requests.
    if (DEV_BYPASS_AUTH) {
      const requestHeaders =
        typeof Request !== "undefined" && input instanceof Request
          ? input.headers
          : undefined;

      const headers = new Headers(
        init.headers ?? requestHeaders
      );

      headers.delete("Authorization");

      return nativeFetch(input, {
        ...init,
        headers,
      });
    }

    const withToken = (token) => {
      const headers = new Headers(init.headers || {});

      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }

      return {
        ...init,
        headers,
      };
    };

    const sentToken = localStorage.getItem(TOKEN_KEY);

    let response = await nativeFetch(
      input,
      withToken(sentToken)
    );

    if (response.status !== 401) {
      return response;
    }

    // Another request may already have refreshed the token.
    const current = localStorage.getItem(TOKEN_KEY);

    const fresh =
      current && current !== sentToken
        ? current
        : await refreshAccessToken();

    if (fresh) {
      response = await nativeFetch(
        input,
        withToken(fresh)
      );

      if (response.status !== 401) {
        return response;
      }
    }

    window.dispatchEvent(
      new Event(AUTH_EXPIRED_EVENT)
    );

    return response;
  };
}
