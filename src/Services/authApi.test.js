import { afterEach, expect, it, vi } from "vitest";
import { loginWithGoogle } from "./authApi";

afterEach(() => vi.unstubAllGlobals());

it("sends Google's one-time code with a security token", async () => {
  const fetch = vi.fn(async (url) => new Response(JSON.stringify(url.endsWith("/auth/csrf") ? { csrf_token: "c" } : { access_token: "a" })));
  vi.stubGlobal("fetch", fetch);
  expect(await loginWithGoogle({ code: "one-time", rememberMe: true })).toEqual({ access_token: "a" });
  const [url, options] = fetch.mock.calls[1];
  expect(url).toMatch(/\/v1\/auth\/google$/);
  expect(options.headers["X-CSRF-Token"]).toBe("c");
  expect(JSON.parse(options.body)).toEqual({ code: "one-time", remember_me: true });
});
