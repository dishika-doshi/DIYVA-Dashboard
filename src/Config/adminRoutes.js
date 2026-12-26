import { lazy } from "react";
import {
  BadgeIndianRupee, Boxes, Building2, Contact, FolderOpen, Handshake, LayoutDashboard, MessageSquareWarning, UserRound, UserRoundSearch, Users,
} from "lucide-react";

const Overview = lazy(() => import("../Pages/Admin/Overview"));
const Leads = lazy(() => import("../Pages/Admin/Leads"));
const Deals = lazy(() => import("../Pages/Admin/Deals"));
const DealDetails = lazy(() => import("../Pages/Admin/DealDetails"));
const Projects = lazy(() => import("../Pages/Admin/Projects"));
const ProjectDetails = lazy(() => import("../Pages/Admin/ProjectDetails"));
const ProjectDepartment = lazy(() => import("../Pages/Admin/ProjectDepartment"));
const ProjectStep = lazy(() => import("../Pages/Admin/ProjectStep"));
const Departments = lazy(() => import("../Pages/Admin/Departments"));
const DepartmentDetails = lazy(() => import("../Pages/Admin/DepartmentDetails"));
const Employees = lazy(() => import("../Pages/Admin/Employees"));
const Contacts = lazy(() => import("../Pages/Admin/Contacts"));
const Partnership = lazy(() => import("../Pages/Admin/Partnership"));
const Grievance = lazy(() => import("../Pages/Admin/Grievance"));
const Profile = lazy(() => import("../Pages/Admin/Profile"));
const Staad = lazy(() => import("../Pages/Admin/Staad"));

export const ADMIN_HOME = "/admin";
const route = (path, element, permission) => ({ path: `${ADMIN_HOME}${path}`, element, permission });

/** The admin dashboard: its own screens, sidebar and layout, apart from the engineering dashboard. */
export const adminRoutes = [
  route("", Overview),
  route("/leads", Leads, "deal.view"),
  route("/leads/:source", Leads, "deal.view"),
  route("/deals", Deals, "deal.view"),
  route("/deals/:dealId", DealDetails, "deal.view"),
  route("/projects", Projects),
  route("/projects/:projectId", ProjectDetails),
  route("/projects/:projectId/departments/:departmentId", ProjectDepartment),
  route("/projects/:projectId/departments/:departmentId/steps/:stepId", ProjectStep),
  route("/departments", Departments, "department.view"),
  route("/departments/:departmentId", DepartmentDetails, "department.view"),
  route("/employees", Employees, "user.view"),
  route("/contacts", Contacts, "contact.view"),
  route("/partnership", Partnership, "partner.approve"),
  route("/grievance", Grievance),
  route("/profile", Profile),
  route("/staad", Staad),
];

/**
 * Who may open the admin dashboard, and which of its screens. This is the one place to change when the
 * four roles (admin, employee, user, client) arrive. Until then: owners and admins of the platform's own
 * organizations, never a partner's or customer's admin.
 */
export function getAdminRoutes(account, role, permissions) {
  if (account?.account_type !== "platform_provider") return [];
  if (role === "superadmin") return adminRoutes;
  if (role !== "admin") return [];
  return adminRoutes.filter((r) => !r.permission || permissions?.includes(r.permission));
}

const item = (id, label, icon, path = `/${id}`) => ({ id, label, icon, path: `${ADMIN_HOME}${path}` });

export const ADMIN_NAV = [
  { id: "overview", title: "Overview", items: [item("dashboard", "Dashboard", LayoutDashboard, "")] },
  { id: "business", title: "Business", items: [
    item("leads", "Leads", UserRoundSearch), item("deals", "Deals", BadgeIndianRupee), item("projects", "Projects", FolderOpen), item("contacts", "Contacts", Contact), item("partnership", "Partnership", Handshake),
  ] },
  { id: "organization", title: "Organization", items: [
    item("employees", "Employees", Users), item("departments", "Departments", Building2), item("grievance", "Grievance", MessageSquareWarning),
  ] },
  { id: "tools", title: "Workspace", items: [item("profile", "Profile", UserRound), item("staad", "STAAD Generator", Boxes)] },
];

export const isAdminNavActive = ({ path }, pathname) =>
  pathname === path || (path !== ADMIN_HOME && pathname.startsWith(`${path}/`));

export function adminSectionTitle(pathname) {
  const hit = ADMIN_NAV.flatMap((s) => s.items).find((i) => isAdminNavActive(i, pathname.replace(/\/$/, "")));
  return hit?.label || "Admin";
}
