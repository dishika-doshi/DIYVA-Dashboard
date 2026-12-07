import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderOpen, Building2, FileSearch, ClipboardCheck, Wind,
  Frame, Mountain, Zap, Grid3x3, ChevronLeft, ChevronRight,
  LogOut, Moon, Sun, Menu, X,
} from "lucide-react";
import { useRecoilValue } from "recoil";
import { userDetailsState, userRoleState, userAccountState, userPermissionsState } from "../../State/User";
import { getAccessibleRoutes } from "../../Config/routeConfig";
import { endSession } from "../../Services/session";

// Order follows the engineering workflow. Items without `path` are planned screens.
const NAV = [
  { id: "projects",    label: "Projects",          icon: FolderOpen,     path: "/projects" },
  { id: "departments", label: "Departments",       icon: Building2,      path: "/departments" },
  { id: "extraction",  label: "Extraction",        icon: FileSearch,     path: "/extraction",   segments: ["extraction"] },
  { id: "qrf",         label: "QRF Frontend",      icon: ClipboardCheck, path: "/qrf",          segments: ["qrf", "qrf-3d"] },
  { id: "mainframe",   label: "Main Frame",        icon: Frame,          path: null },
  { id: "windscreen",  label: "Wind Screen",       icon: Wind,           path: "/wind-screen",  segments: ["wind-screen", "wind-load"] },
  { id: "elevations",  label: "Elevations",        icon: Mountain,       path: null },
  { id: "seismic",     label: "Seismic Loads",     icon: Zap,            path: null },
  { id: "purlin",      label: "Purlin & Girt",     icon: Grid3x3,        path: "/purlin-girt",  segments: ["purlin-girt", "des"] },
];

const ENGINEERING_SEGMENTS = NAV.flatMap((n) => n.segments || []);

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

export default function EngineeringSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useRecoilValue(userDetailsState);
  const role = useRecoilValue(userRoleState);
  const account = useRecoilValue(userAccountState);
  const permissions = useRecoilValue(userPermissionsState);
  // Only show screens this user may open (same rule the router applies).
  const accessiblePaths = useMemo(
    () => getAccessibleRoutes(account, role, permissions).map((r) => r.path),
    [account, role, permissions]
  );
  const isMobile = useIsMobile();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const parts = location.pathname.split("/").filter(Boolean);
  const isActive = (item) => {
    if (item.id === "projects") {
      return parts[0] === "projects" && !parts.some((p) => ENGINEERING_SEGMENTS.includes(p));
    }
    if (item.id === "departments") return parts[0] === "departments";
    return (item.segments || []).some((seg) => parts.includes(seg));
  };

  const showLabels = isMobile || !collapsed;
  const width = isMobile ? 264 : collapsed ? "var(--sidebar-w-collapsed)" : "var(--sidebar-w)";
  const fullName = user?.first_name ? `${user.first_name} ${user.last_name || ""}`.trim() : user?.email;

  const nav = (
    <motion.aside
      animate={{ width }}
      transition={{ duration: isMobile ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Main navigation"
      style={{
        width, minWidth: width, height: "100vh", background: "var(--surface)",
        borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column",
        position: isMobile ? "fixed" : "sticky", top: 0, left: 0, overflow: "hidden", zIndex: 60,
        transform: isMobile && !mobileOpen ? "translateX(-100%)" : "none",
        transition: isMobile ? "transform .22s ease" : undefined,
      }}
    >
      <div style={{ height: "var(--header-h)", display: "flex", alignItems: "center", padding: "0 14px", borderBottom: "1px solid var(--line)", gap: 10, flexShrink: 0 }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: "linear-gradient(135deg,#0a6cff,#2ea0ff)", color: "#fff", fontWeight: 800, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          DP
        </div>
        {showLabels && <div style={{ fontWeight: 800, fontSize: 14, color: "var(--text)", whiteSpace: "nowrap", flex: 1 }}>DIY Prefab · Engineering</div>}
        {isMobile ? (
          <button onClick={() => setMobileOpen(false)} aria-label="Close menu" style={{ background: "none", border: "none", color: "var(--text-3)", cursor: "pointer" }}>
            <X size={18} />
          </button>
        ) : (
          <button onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} style={{ background: "none", border: "none", color: "var(--text-3)", cursor: "pointer", marginLeft: collapsed ? -4 : 0 }}>
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
      </div>

      <nav style={{ flex: 1, overflowY: "auto", padding: 10, display: "flex", flexDirection: "column", gap: 2 }}>
        {NAV.filter((item) => !item.path || accessiblePaths.includes(item.path)).map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          const planned = !item.path;
          return (
            <button
              key={item.id}
              onClick={() => item.path && navigate(item.path)}
              disabled={planned}
              aria-current={active ? "page" : undefined}
              title={planned ? `${item.label} (coming soon)` : item.label}
              style={{
                display: "flex", alignItems: "center", gap: 10, width: "100%", height: 38,
                padding: showLabels ? "0 10px" : 0, justifyContent: showLabels ? "flex-start" : "center",
                borderRadius: 9, border: "none", cursor: planned ? "not-allowed" : "pointer",
                background: active ? "var(--brand-soft, rgba(10,108,255,.10))" : "transparent",
                color: active ? "var(--brand)" : planned ? "var(--text-4, var(--text-3))" : "var(--text-2)",
                opacity: planned ? 0.55 : 1, fontSize: 13.5, fontWeight: active ? 700 : 500, textAlign: "left",
              }}
            >
              <Icon size={17} style={{ flexShrink: 0 }} />
              {showLabels && <span style={{ flex: 1, whiteSpace: "nowrap" }}>{item.label}</span>}
              {showLabels && planned && (
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".04em", padding: "2px 6px", borderRadius: 6, background: "var(--line)", color: "var(--text-3)" }}>SOON</span>
              )}
            </button>
          );
        })}
      </nav>

      <div style={{ borderTop: "1px solid var(--line)", padding: 10, display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
        <button
          onClick={() => setDark((d) => !d)}
          title={dark ? "Light mode" : "Dark mode"}
          style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", height: 34, padding: showLabels ? "0 10px" : 0, justifyContent: showLabels ? "flex-start" : "center", borderRadius: 8, border: "none", background: "transparent", cursor: "pointer", color: "var(--text-3)", fontSize: 13, fontWeight: 500 }}
        >
          {dark ? <Sun size={15} /> : <Moon size={15} />}
          {showLabels && (dark ? "Light mode" : "Dark mode")}
        </button>

        {user && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: showLabels ? "6px 6px" : "6px 0", justifyContent: showLabels ? "flex-start" : "center" }}>
            <button
              onClick={() => navigate("/profile")}
              title="Profile"
              style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", cursor: "pointer", minWidth: 0, flex: 1, textAlign: "left", padding: 0 }}
            >
              <span style={{ width: 30, height: 30, borderRadius: 8, background: "linear-gradient(135deg,#0a6cff,#2ea0ff)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 12, flexShrink: 0 }}>
                {(user.first_name || user.email || "U")[0].toUpperCase()}
              </span>
              {showLabels && (
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 12.5, fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fullName}</span>
                  <span style={{ display: "block", fontSize: 11, color: "var(--text-3)", textTransform: "capitalize" }}>{user.role || "Engineer"}</span>
                </span>
              )}
            </button>
            {showLabels && (
              <button onClick={endSession} title="Sign out" aria-label="Sign out" style={{ background: "none", border: "none", color: "var(--text-3)", cursor: "pointer", padding: 6 }}>
                <LogOut size={16} />
              </button>
            )}
          </div>
        )}
        {user && !showLabels && (
          <button onClick={endSession} title="Sign out" aria-label="Sign out" style={{ background: "none", border: "none", color: "var(--text-3)", cursor: "pointer", height: 32 }}>
            <LogOut size={16} />
          </button>
        )}
      </div>
    </motion.aside>
  );

  if (!isMobile) return nav;

  return (
    <>
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: 52, zIndex: 50, background: "var(--surface)", borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", padding: "0 12px", gap: 10 }}>
        <button onClick={() => setMobileOpen(true)} aria-label="Open menu" style={{ background: "none", border: "none", color: "var(--text)", cursor: "pointer" }}>
          <Menu size={22} />
        </button>
        <strong style={{ color: "var(--text)", fontSize: 14 }}>DIY Prefab · Engineering</strong>
      </div>
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)", zIndex: 55 }}
          />
        )}
      </AnimatePresence>
      {nav}
    </>
  );
}