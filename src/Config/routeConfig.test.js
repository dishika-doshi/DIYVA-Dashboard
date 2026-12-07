import { describe, expect, it } from "vitest";
import { getAccessibleRoutes, hasWorkspaceAccess } from "./routeConfig";

const paths = (routes) => routes.map((r) => r.path);
const staff = { account_type: "platform_provider", role: "employee" };

describe("role-based access", () => {
  it("gives super-admins every route", () => {
    expect(paths(getAccessibleRoutes(staff, "superadmin", []))).toContain("/departments");
  });

  it("gives employees the workflow screens but not departments without the permission", () => {
    const p = paths(getAccessibleRoutes(staff, "employee", []));
    expect(p).toEqual(expect.arrayContaining(["/projects", "/extraction", "/qrf", "/wind-screen", "/purlin-girt"]));
    expect(p).not.toContain("/departments");
  });

  it("gives departments to employees holding department.view", () => {
    expect(paths(getAccessibleRoutes(staff, "employee", ["department.view"]))).toContain("/departments");
  });

  it("limits customers and partners to their profile", () => {
    for (const role of ["customer", "partner"]) {
      const routes = getAccessibleRoutes({ account_type: role, role }, role, []);
      expect(paths(routes)).toEqual(["/profile"]);
      expect(hasWorkspaceAccess(routes)).toBe(false);
    }
  });

  it("denies unknown roles everything", () => {
    expect(getAccessibleRoutes(staff, "visitor", [])).toEqual([]);
  });

  it("keeps the original partner/customer account-admin access", () => {
    const routes = getAccessibleRoutes({ account_type: "partner", role: "admin" }, "admin", []);
    expect(paths(routes)).toContain("/departments");
  });

  it("protects every engineering route with a role", () => {
    const all = getAccessibleRoutes(staff, "customer", ["department.view"]);
    expect(paths(all)).not.toContain("/projects/:projectId/wind-load/:runId");
  });
});
