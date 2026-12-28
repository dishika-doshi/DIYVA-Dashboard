import { Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import { useRecoilValue } from "recoil";
import Topbar from "../Common/Navbar/Topbar";
import EngineeringSidebar from "../Common/Sidebar/EngineeringSidebar";
import CommandPalette from "../Components/Admin/CommandPalette";
import NotificationBell from "../Components/Admin/NotificationBell";
import { usePointerLight } from "../Components/Admin/Motion";
import EmailVerificationPopup from "../Components/Shared/EmailVerificationPopup";
import RouteErrorBoundary from "../Components/Shared/RouteErrorBoundary";
import { userDetailsState } from "../State/User";
import { getAccessibleRoutes } from "../Config/routeConfig";
import { NAV_SECTIONS, currentSectionTitle, isNavActive } from "../Common/Sidebar/navItems";
import "../Utils/theme"; // applies the saved light / dark theme and loads its styles
import "../Styles/shell.css";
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

const PageLoader = () => (
  <div style={{ display: "flex", justifyContent: "center", padding: 80 }}>
    <div className="tw-w-10 tw-h-10 tw-border-4 tw-border-transparent tw-rounded-full tw-animate-spin" style={{ borderTopColor: "var(--brand)" }} />
  </div>
);

// Both dashboards share this frame. `area` says which screens it lists: these for engineering, AdminLayout's for admin.
const MAIN_AREA = {
  base: "",
  home: "/dashboard",
  profile: "/profile",
  sections: NAV_SECTIONS,
  routes: getAccessibleRoutes,
  isActive: isNavActive,
  title: currentSectionTitle,
};

const COLLAPSE_KEY = "diyva.sidebarCollapsed";

function useIsMobile(breakpoint = 900) {
  const query = `(max-width: ${breakpoint}px)`;
  const [mobile, setMobile] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (e) => setMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return mobile;
}

const AuthLayout = ({ children, area = MAIN_AREA }) => {
  usePointerLight();
  const userDetails = useRecoilValue(userDetailsState);
  const location = useLocation();
  const isMobile = useIsMobile();
  const [showVerificationPopup, setShowVerificationPopup] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSE_KEY) === "1"; } catch { return false; }
  });

  useEffect(() => {
    setShowVerificationPopup(userDetails?.account_status === "pending");
  }, [userDetails]);

  useEffect(() => setMobileOpen(false), [location.pathname]);

  // The QRF form page uses the whole content area instead of a padded, centred column.
  const bleed = /^\/projects\/[^/]+\/qrf\/[^/]+/.test(location.pathname);

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try { localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1"); } catch { /* storage unavailable */ }
      return !c;
    });

  return (
    <MotionConfig reducedMotion="user">
    <div className="shell dash-root shell--premium">
      <Backdrop />
      <Topbar
        area={area}
        tools={<><CommandPalette area={area} /><NotificationBell base={area.base} /></>}
        isMobile={isMobile}
        collapsed={collapsed}
        onToggleSidebar={isMobile ? () => setMobileOpen(true) : toggleCollapsed}
      />
      <div className="shell-body">
        <EngineeringSidebar
          area={area}
          isMobile={isMobile}
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
        <main key={location.pathname} className={`page-enter app-main dash-main${bleed ? " app-main--bleed" : ""}`}>
          <div className="app-main-inner">
            <RouteErrorBoundary resetKey={location.pathname} home={area.home}>
              <Suspense fallback={<PageLoader />}>{children}</Suspense>
            </RouteErrorBoundary>
          </div>
        </main>
      </div>
      {showVerificationPopup && <EmailVerificationPopup userDetails={userDetails} profilePath={area.profile} onClose={() => setShowVerificationPopup(false)} />}
    </div>
    </MotionConfig>
  );
};

export default AuthLayout;
