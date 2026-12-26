import { describe, expect, it } from "vitest";
import { ADMIN_NAV, adminRoutes, adminSectionTitle, getAdminRoutes, isAdminNavActive } from "./adminRoutes";
import { routeConfig } from "./routeConfig";

const paths = (routes) => routes.map((r) => r.path);
const platform = { account_type: "platform_provider" };

describe("admin dashboard access", () => {
  it("is open to owners, and to admins screen by screen", () => {
    expect(getAdminRoutes(platform, "superadmin", [])).toHaveLength(adminRoutes.length);
    const p = paths(getAdminRoutes(platform, "admin", ["deal.view"]));
    expect(p).toEqual(expect.arrayContaining(["/admin", "/admin/deals", "/admin/grievance"]));
    expect(p).not.toContain("/admin/employees");
  });

  it("is closed to everyone else", () => {
    expect(getAdminRoutes(platform, "employee", ["deal.view"])).toEqual([]);
    expect(getAdminRoutes({ account_type: "partner" }, "admin", ["deal.view"])).toEqual([]);
    expect(getAdminRoutes({ account_type: "customer" }, "superadmin", [])).toEqual([]);
    expect(getAdminRoutes(undefined, undefined, undefined)).toEqual([]);
  });

  it("shares no address with the engineering dashboard", () => {
    expect(paths(adminRoutes).filter((p) => !/^\/admin(\/|$)/.test(p))).toEqual([]);
    expect(paths(routeConfig).filter((p) => p.startsWith("/admin"))).toEqual([]);
  });

  it("highlights exactly one sidebar entry", () => {
    const active = (path) => ADMIN_NAV.flatMap((s) => s.items).filter((i) => isAdminNavActive(i, path)).map((i) => i.id);
    expect(active("/admin")).toEqual(["dashboard"]);
    expect(active("/admin/projects/p1/departments/d1")).toEqual(["projects"]);
    expect(adminSectionTitle("/admin/deals/d1")).toBe("Deals");
    expect(active("/admin/leads/whatsapp")).toEqual(["leads"]);
    expect(active("/admin/staad")).toEqual(["staad"]);
    expect(adminSectionTitle("/admin/profile")).toBe("Profile");
  });
});
