// utils/permissions.js

export const permissionMap = {
  createUser: "user.create",
  updateUser: "user.update",
  deleteUser: "user.delete",
  approveUser: "user.approve",
  viewUser: "user.view",

  createContact: "contact.create",
  updateContact: "contact.update",
  deleteContact: "contact.delete",
  viewContact: "contact.view",

  createDeal: "deal.create",
  updateDeal: "deal.update",
  deleteDeal: "deal.delete",
  viewDeal: "deal.view",

  createDepartment: "department.create",
  updateDepartment: "department.update",
  deleteDepartment: "department.delete",
  assignDepartment: "department.assign",
  viewDepartment: "department.view",

  createStage: "stage.create",
  updateStage: "stage.update",
  deleteStage: "stage.delete",
  assignStage: "stage.assign",
  viewStage: "stage.view",

  approvePartner: "partner.approve",

  createUserRole: "admin.roles",
  systemAdmin: "admin.system",
  manageUsers: "admin.users",
};

/**
 * Check if user has at least one required permission.
 * Always return true for 'superadmin'.
 */
export const hasPermission = (
  userPermissions,
  requiredPermissions,
  userRole
) => {
  if (userRole === "superadmin") {
    return true;
  }
  // No permissions required → allow
  if (!requiredPermissions || requiredPermissions.length === 0) {
    return true;
  }
  // Full-access system admin
  if (userPermissions.includes("admin.system")) {
    return true;
  }
  // Otherwise check intersection
  return requiredPermissions.some((p) => userPermissions.includes(p));
};

/**
 * Filter routes by role + permission.
 * For superadmin: skip permission check.
 */
export const filterRoutesByPermissions = (
  routes,
  userRole,
  userPermissions = []
) => {
  // console.log(userPermissions);
  return routes.filter((route) => {
    // Role check always applies
    if (!route.roles.includes(userRole)) {
      return false;
    }
    // Permission check (skipped for superadmin)
    return hasPermission(userPermissions, route.permissions, userRole);
  });
};

/**
 * Check if user has at least one of the required permissions.
 * Superadmin bypasses all checks.
 */
export function canPerform(
  userAccountDetails,
  userRole,
  userPermissions = [],
  requiredPermissions = []
) {
  // console.log("canPerform:", {
  //   userRole,
  //   userPermissions,
  //   requiredPermissions,
  //   userAccountDetails,
  // });

  // Superadmin bypasses all checks
  if (userRole === "superadmin" || userAccountDetails.role === "admin") {
    // console.log("=================", userAccountDetails);
    return true;
  }

  // Admin with system permission bypasses all checks
  if (userPermissions.includes("admin.system")) {
    return true;
  }

  // If no specific permissions are required, allow only authenticated roles
  if (!requiredPermissions || requiredPermissions.length === 0) {
    return Boolean(userRole);
  }

  // Check if user has at least one of the required permissions
  const hasAny = requiredPermissions.some((p) => userPermissions.includes(p));
  if (hasAny) {
    return true;
  }

  // Otherwise explicitly deny
  return false;
}

/**
 * Checks if the user can access a specific route based on permissions.
 * current user's permission codes
 * permissions required for the route
 */
export function canAccessRoute(
  userRole,
  userPermissions = [],
  requiredPermissions = []
) {
  // Superadmin bypasses all checks
  if (userRole === "superadmin") return true;

  // If no specific permissions required, allow
  if (!requiredPermissions || requiredPermissions.length === 0) return true;

  // Otherwise, check if user has at least one required permission
  return requiredPermissions.some((p) => userPermissions.includes(p));
}


