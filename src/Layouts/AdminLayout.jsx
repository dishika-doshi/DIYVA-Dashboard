import { useLocation } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import AuthLayout from "./AuthLayout";
import CommandPalette from "../Components/Admin/CommandPalette";
import NotificationBell from "../Components/Admin/NotificationBell";
import { usePointerLight } from "../Components/Admin/Motion";
import { ADMIN_HOME, ADMIN_NAV, adminSectionTitle, getAdminRoutes, isAdminNavActive } from "../Config/adminRoutes";
import "../Styles/admin.css";
import "../Styles/adminPremium.css";

/** Slow light behind the page, and a sweep across it on every navigation. */
function Backdrop() {
  const { pathname } = useLocation();
  return (
    <>
      <div className="ad-sky" aria-hidden="true"><i /><i /><i /></div>
      <motion.div key={pathname} className="ad-sweep" aria-hidden="true" initial={{ x: "-34vw", opacity: 1 }} animate={{ x: "100vw", opacity: [1, 1, 0] }} transition={{ duration: 0.95, ease: [0.5, 0, 0.2, 1] }} />
    </>
  );
}

const ADMIN_AREA = {
  home: ADMIN_HOME,
  profile: `${ADMIN_HOME}/profile`,
  sections: ADMIN_NAV,
  routes: getAdminRoutes,
  isActive: isAdminNavActive,
  title: adminSectionTitle,
  badge: "Admin",
  tools: <><CommandPalette /><NotificationBell /></>,
  collapseFromTopbarOnly: true,
  className: "shell--admin",
  backdrop: <Backdrop />,
};

/** The admin dashboard's frame: its own navigation, look and motion around the shared shell. */
export default function AdminLayout({ children }) {
  usePointerLight();
  return <MotionConfig reducedMotion="user"><AuthLayout area={ADMIN_AREA}>{children}</AuthLayout></MotionConfig>;
}
