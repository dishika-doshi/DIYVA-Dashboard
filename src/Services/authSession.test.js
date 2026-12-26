import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCredentials, closeOrganization, getAccessToken, hasOpenOrganization, openOrganization, renewSession, startSession, withAccessToken,
} from "./authSession";
import { appAccessFor, blockedReason, extractToken, groupPermissions } from "./organizationAccess";

const json = (status, body) => new Response(JSON.stringify(body), { status });
let refresh;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  refresh = vi.fn(() => json(200, { access_token: "new", expires_in: 300, access: "full" }));
  vi.stubGlobal("fetch", vi.fn(async (url) => (url.endsWith("/auth/csrf") ? json(200, { csrf_token: "c" }) : refresh())));
});
afterEach(() => vi.unstubAllGlobals());

describe("auth session", () => {
  it("keeps the app closed until an organization is opened", () => {
    startSession({ access_token: "a", expires_in: 300 });
    expect(getAccessToken()).toBe("a");
    expect(hasOpenOrganization()).toBe(false);
    openOrganization({ id: "t1", name: "Acme" });
    expect(hasOpenOrganization()).toBe(true);
    closeOrganization();
    expect(hasOpenOrganization()).toBe(false);
    expect(getAccessToken()).toBe("a");
  });

  it("renews once for concurrent calls when the token is about to expire", async () => {
    startSession({ access_token: "a", expires_in: 10 });
    expect(await Promise.all([1, 2, 3].map(() => withAccessToken((t) => t)))).toEqual(["new", "new", "new"]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("renews and retries once after a 401", async () => {
    startSession({ access_token: "a", expires_in: 300 });
    const fn = vi.fn(async (t) => { if (t === "a") throw Object.assign(new Error("x"), { status: 401 }); return t; });
    expect(await withAccessToken(fn)).toBe("new");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("does not retry a wrong password", async () => {
    startSession({ access_token: "a", expires_in: 300 });
    const fn = vi.fn(async () => { throw Object.assign(new Error("x"), { status: 401, code: "invalid_credentials" }); });
    await expect(withAccessToken(fn)).rejects.toThrow("x");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("treats a refusal as the end of the session, but not an outage", async () => {
    startSession({ access_token: "a", expires_in: 300 });
    refresh = vi.fn(() => json(503, {}));
    expect((await renewSession()).ended).toBe(false);
    refresh = vi.fn(() => json(401, {}));
    expect((await renewSession()).ended).toBe(true);
  });

  it("ends an expired session the service answers with 400, after one more try", async () => {
    const rejected = () => json(400, { error: { code: "request_rejected", message: "The request was rejected." } });
    startSession({ access_token: "a", expires_in: 10 });
    refresh = vi.fn(rejected);
    await expect(withAccessToken((t) => t)).rejects.toMatchObject({ status: 401 });
    expect(refresh).toHaveBeenCalledTimes(2);
    refresh = vi.fn(() => json(200, { access_token: "new", expires_in: 300 })).mockImplementationOnce(rejected);
    expect((await renewSession()).token).toBe("new");
  });

  it("does not bring a session back when the user signs out during renewal", async () => {
    startSession({ access_token: "a", expires_in: 300 });
    const pending = renewSession();
    clearCredentials();
    expect((await pending).token).toBeNull();
    expect(getAccessToken()).toBeNull();
  });
});

describe("organization access", () => {
  it("gives owners everything and everybody else the least access", () => {
    expect(appAccessFor({ owner: true, membership: { kind: "customer" } }).role).toBe("superadmin");
    expect(appAccessFor({ owner: false, membership: { kind: "employee" } }).role).toBe("employee");
    expect(appAccessFor({ owner: false, membership: { kind: "partner" } }).role).toBe("partner");
    expect(appAccessFor({ owner: false, membership: { kind: "unknown" } }).role).toBe("customer");
  });
  it("explains why a membership cannot be opened", () => {
    expect(blockedReason({ status: "active", approval: "not_required" })).toBeNull();
    expect(blockedReason({ status: "active", approval: "pending" })).toBe("Awaiting approval");
    expect(blockedReason({ status: "suspended", approval: "approved" })).toBe("Suspended");
  });
  it("reads tokens from links and bare codes", () => {
    expect(extractToken("https://x.co/verify-email#token=abc")).toBe("abc");
    expect(extractToken("https://x.co/verify-email?token=abc")).toBe("abc");
    expect(extractToken(" abc ")).toBe("abc");
    expect(extractToken("https://x.co/")).toBe("");
  });
  it("groups permissions by resource", () => {
    expect(groupPermissions(["user.read", "user.assign_role"])).toEqual([{ resource: "User", actions: "read, assign role" }]);
  });
});
