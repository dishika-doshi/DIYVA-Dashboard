import { lazy } from "react";
import { Navigate } from "react-router-dom";
import { createElement } from "react";

// Pages are loaded on demand so the first screen stays small.
const Profile = lazy(() => import("../Pages/Profile/Profile"));
const Projects = lazy(() => import("../Pages/Projects/Projects"));
const ProjectDetails = lazy(() => import("../Pages/Projects/ProjectDetails/ProjectDetails"));
const DepartmentStepsPage = lazy(() => import("../Pages/Projects/ProjectDetails/DepartmentStepsPage"));
const StepDetailsPage = lazy(() => import("../Pages/Projects/ProjectDetails/StepDetailsPage"));
const Departments = lazy(() => import("../Pages/Departments/Departments"));
const DepartmentDetails = lazy(() => import("../Pages/Departments/DepartmentDetails"));

// Engineering workflow
const ExtractionHub = lazy(() => import("../Pages/Engineering/ExtractionHub"));
const ExtractionPage = lazy(() => import("../Pages/Engineering/ExtractionPage"));
const QrfHub = lazy(() => import("../Pages/Engineering/QrfHub"));
const WindHub = lazy(() => import("../Pages/Engineering/WindHub"));
const PurlinHub = lazy(() => import("../Pages/Engineering/PurlinHub"));
const WindLoadPage = lazy(() => import("../Pages/Projects/WindLoadPage"));
const PurlinGirtPage = lazy(() => import("../Pages/Projects/PurlinGirtPage"));
const QRF3DViewPage = lazy(() => import("../Pages/Projects/QRF3DViewPage"));
const DESPage = lazy(() => import("../Pages/Projects/DESPage"));

const HomeRedirect = () => createElement(Navigate, { to: "/projects", replace: true });

// Roles and permissions mirror the original application's route table.
const STAFF = ["employee", "admin", "superadmin"];
const EVERYONE = ["customer", "partner", "employee", "admin", "superadmin"];
const route = (path, name, element, roles = STAFF, permissions = []) => ({ path, name, element, roles, permissions });

export const routeConfig = [
  route("/", "Home", HomeRedirect),
  route("/profile", "Profile", Profile, EVERYONE),

  // Projects & departments
  route("/projects", "Projects", Projects),
  route("/projects/:projectId", "Project Details", ProjectDetails),
  route("/projects/:projectId/departments/:departmentId", "Department Steps", DepartmentStepsPage),
  route("/projects/:projectId/departments/:departmentId/steps/:stepId", "Step Details", StepDetailsPage),
  route("/departments", "Departments", Departments, STAFF, ["department.view"]),
  route("/departments/:deptId", "Department Details", DepartmentDetails, STAFF, ["department.view"]),

  // Engineering workflow: extraction -> QRF verification -> calculations.
  // Same access as the project screens they belong to.
  route("/extraction", "Extraction", ExtractionHub),
  route("/projects/:projectId/extraction", "Extraction & Verification", ExtractionPage),
  route("/qrf", "QRF Frontend", QrfHub),
  route("/wind-screen", "Wind Screen", WindHub),
  route("/purlin-girt", "Purlin & Girt", PurlinHub),
  route("/projects/:projectId/wind-load/:runId", "Wind Load Calculation", WindLoadPage),
  route("/projects/:projectId/purlin-girt/:designRunId", "Purlin & Girt Design", PurlinGirtPage),
  route("/projects/:projectId/qrf-3d", "3D Frame Geometry", QRF3DViewPage),
  route("/projects/:projectId/des/:desRunId", "Design Estimation Sheet", DESPage),
];

/**
 * Screens the user may open: the role must match; super-admins see everything;
 * partner/customer account admins keep their original access; everyone else needs the
 * route's permission (routes without one only need the role).
 */
export function getAccessibleRoutes(userAccountDetails, userRole, userPermissions) {
  return routeConfig.filter((r) => {
    if (!r.roles.includes(userRole)) return false;
    if (userRole === "superadmin") return true;

    if (
      (userAccountDetails?.account_type === "customer" || userAccountDetails?.account_type === "partner") &&
      userAccountDetails?.role === "admin"
    ) {
      return true;
    }

    if (!r.permissions || r.permissions.length === 0) return true;
    return r.permissions.some((perm) => userPermissions?.includes(perm));
  });
}

/** True when the user can open nothing but their profile. */
export const hasWorkspaceAccess = (routes) => routes.some((r) => r.path !== "/profile");