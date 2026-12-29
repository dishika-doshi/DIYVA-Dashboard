import { afterEach, expect, it, vi } from "vitest";

vi.mock("../Config/env", () => ({
  TEST_MODE: true, MOCK_MODE: false,
  env: { apiBaseUrl: "/api/v1", windApiUrl: "https://wind.example", engineeringApiUrl: "https://main.example", windApiToken: "t", authBaseUrl: "", socketUrl: "", fileServerUrl: "" },
}));
const { getPurlinDesign, getWindResults } = await import("./windApi");

afterEach(() => vi.unstubAllGlobals());

it("sends wind calls to the wind backend and purlin/girt calls to the main one", async () => {
  const fetch = vi.fn(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  await getWindResults("w1");
  await getPurlinDesign("p1");
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(["https://wind.example/api/v1/wind/results/w1", "https://main.example/api/v1/purlin-girt/p1"]);
});
