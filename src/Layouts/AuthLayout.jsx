import { Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useRecoilValue } from "recoil";
import Topbar from "../Common/Navbar/Topbar";
import EngineeringSidebar from "../Common/Sidebar/EngineeringSidebar";
import EmailVerificationPopup from "../Components/Shared/EmailVerificationPopup";
import RouteErrorBoundary from "../Components/Shared/RouteErrorBoundary";
import { userDetailsState } from "../State/User";
import { getAccessibleRoutes } from "../Config/routeConfig";
import { NAV_SECTIONS, currentSectionTitle, isNavActive } from "../Common/Sidebar/navItems";
import "../Utils/theme"; // applies the saved light / dark theme and loads its styles
import "../Styles/shell.css";

const PageLoader = () => (
  <div style={{ display: "flex", justifyContent: "center", padding: 80 }}>
    <div className="tw-w-10 tw-h-10 tw-border-4 tw-border-transparent tw-rounded-full tw-animate-spin" style={{ borderTopColor: "var(--brand)" }} />
  </div>
);

// What the frame shows for the engineering dashboard. The admin dashboard passes its own (AdminLayout).
const MAIN_AREA = {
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
    <div className={`shell dash-root ${area.className || ""}`}>
      {area.backdrop}
      <Topbar
        area={area}
        isMobile={isMobile}
        collapsed={collapsed}
        onToggleSidebar={isMobile ? () => setMobileOpen(true) : toggleCollapsed}
      />
      <div className="shell-body">
        <EngineeringSidebar
          area={area}
          isMobile={isMobile}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapsed}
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
  );
};

export default AuthLayout;
