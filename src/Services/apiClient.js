
import { env } from "../Config/env";
import { AUTH_EXPIRED_EVENT, TOKEN_KEY, TOKEN_REFRESHED_EVENT, refreshAccessToken, renewSession } from "./authSession";
import axios from "axios";
import { handleMockRequest, resetMockDb } from "../Mock/mockServer";

export { AUTH_EXPIRED_EVENT, TOKEN_KEY, TOKEN_REFRESHED_EVENT, refreshAccessToken };

const isMockApiUrl = (value) => {
  try {
    // Only same-origin /api/v1 calls belong to the mock backend; the DIY Wind API lives on its own origin.
    const url = new URL(value, window.location.href);
    return url.origin === window.location.origin && url.pathname.startsWith("/api/v1/");
  } catch {
    return false;
  }
};

// Mock mode blocks cross-origin requests, except to the configured wind and engineering backends.
const isAllowedExternal = (value) => {
  try {
    const { origin } = new URL(value, window.location.href);
    return [env.windApiUrl, env.engineeringApiUrl].some((base) => base && new URL(base).origin === origin);
  } catch {
    return false;
  }
};

const requestParts = (method, value, body) => {
  const url = new URL(value, window.location.href);
  const path = url.pathname.replace(/^\/api\/v1/, "") || "/";
  const query = Object.fromEntries(url.searchParams.entries());
  const form = typeof FormData !== "undefined" && body instanceof FormData ? body : null;
  let parsedBody = body;

  if (typeof body === "string") {
    try {
      parsedBody = JSON.parse(body);
    } catch {
      parsedBody = body;
    }
  }

  return handleMockRequest({
    method,
    path,
    query,
    body: form ? null : parsedBody,
    form,
  });
};

export function installApiClient({ mockMode = false } = {}) {
  if (
    typeof window === "undefined" ||
    window.__diyvaApiClientInstalled
  ) {
    return;
  }

  window.__diyvaApiClientInstalled = true;

  const nativeFetch = window.fetch.bind(window);

  if (mockMode) {
    window.fetch = async (input, init = {}) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (!isMockApiUrl(url)) {
        if (new URL(url, window.location.href).origin !== window.location.origin && !isAllowedExternal(url)) {
          throw new Error("External network requests are disabled in mock mode.");
        }
        return nativeFetch(input, init);
      }

      const method = init.method || input?.method || "GET";
      const result = requestParts(method, url, init.body);
      return new Response(JSON.stringify(result.body), {
        status: result.status,
        headers: { "Content-Type": "application/json" },
      });
    };

    const nativeAxiosAdapter = axios.getAdapter(axios.defaults.adapter);
    axios.defaults.adapter = async (config) => {
      const url = axios.getUri(config);
      if (!isMockApiUrl(url)) {
        if (new URL(url, window.location.href).origin !== window.location.origin) {
          throw new Error("External network requests are disabled in mock mode.");
        }
        return nativeAxiosAdapter(config);
      }

      const result = requestParts(config.method, url, config.data);
      return {
        data: result.body,
        status: result.status,
        statusText: result.status >= 400 ? "Mock Error" : "OK",
        headers: { "content-type": "application/json" },
        config,
        request: null,
      };
    };

    window.__mockReset = resetMockDb;
    return;
  }

  window.fetch = async (input, init = {}) => {
    const url =
      typeof input === "string"
        ? input
        : input?.url || "";

    // Only intercept requests to the main backend.
    if (!env.apiBaseUrl || !url.startsWith(env.apiBaseUrl)) {
      return nativeFetch(input, init);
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

    const { token: fresh, ended = true } =
      current && current !== sentToken
        ? { token: current }
        : await renewSession();

    if (fresh) {
      response = await nativeFetch(
        input,
        withToken(fresh)
      );

      if (response.status !== 401) {
        return response;
      }
    }

    // An auth-service outage is not a sign-out; the next request tries again.
    if (fresh || ended) window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));

    return response;
  };
}
