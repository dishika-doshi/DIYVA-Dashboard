import AuthLayout from "./AuthLayout";
import { ADMIN_HOME, ADMIN_NAV, adminSectionTitle, getAdminRoutes, isAdminNavActive } from "../Config/adminRoutes";

const ADMIN_AREA = {
  base: ADMIN_HOME,
  home: ADMIN_HOME,
  profile: `${ADMIN_HOME}/profile`,
  sections: ADMIN_NAV,
  routes: getAdminRoutes,
  isActive: isAdminNavActive,
  title: adminSectionTitle,
  badge: "Admin",
};

/** The admin dashboard: the shared frame with its own navigation. */
export default function AdminLayout({ children }) {
  return <AuthLayout area={ADMIN_AREA}>{children}</AuthLayout>;
}
