import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, UserRound, ChevronDown } from "lucide-react";
import { useRecoilValue } from "recoil";
import { userDetailsState } from "../../State/User";
import { endSession } from "../../Services/session";
import { useTheme } from "../../Utils/theme";
import wordmarkDark from "../../assets/brand/wordmark-dark.png";
import wordmarkLight from "../../assets/brand/wordmark-light.png";
import "../../Styles/shell.css";

const initialsOf = (u) => {
  const a = (u?.first_name || u?.email || "U")[0];
  const b = u?.last_name?.[0] || "";
  return (a + b).toUpperCase();
};

/** Full-width top bar: logo, sidebar toggle, current section, theme switch and profile menu. */
export default function Topbar({ area, tools, isMobile, collapsed, onToggleSidebar }) {
  const user = useRecoilValue(userDetailsState);
  const location = useLocation();
  const navigate = useNavigate();
  const { resolved, setPreference } = useTheme();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const fullName = user?.first_name ? `${user.first_name} ${user.last_name || ""}`.trim() : user?.email || "Account";
  const role = user?.role === "superadmin" ? "Owner" : (user?.role || "Engineer").replaceAll("_", " ");
  const title = area.title(location.pathname);
  const dark = resolved === "dark";
  const ToggleIcon = isMobile ? Menu : collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <header className="topbar">
      <button
        type="button" className="icon-btn" onClick={onToggleSidebar}
        aria-label={isMobile ? "Open menu" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <ToggleIcon size={22} />
      </button>

      <Link to={area.home} className="topbar-brand" aria-label="DIY Prefab — go to dashboard">
        <img className="logo-light-theme" src={wordmarkDark} alt="DIY Prefab" />
        <img className="logo-dark-theme" src={wordmarkLight} alt="" aria-hidden="true" />
      </Link>

      {area.badge && <span className="topbar-area">{area.badge}</span>}
      <span className="topbar-sep" aria-hidden="true" />
      <div className="topbar-crumb">
        <small>{user?.organization_name || "Engineering"}</small>
        <AnimatePresence mode="wait" initial={false}>
          <motion.strong
            key={title}
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {title}
          </motion.strong>
        </AnimatePresence>
      </div>

      <div style={{ flex: 1 }} />

      {tools}

      <button
        type="button" className="icon-btn" onClick={() => setPreference(dark ? "light" : "dark")}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={dark ? "sun" : "moon"} style={{ display: "flex" }}
            initial={{ rotate: -70, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 70, opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.22 }}
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </motion.span>
        </AnimatePresence>
      </button>

      <div ref={wrap} style={{ position: "relative" }}>
        <button
          type="button" className="profile-btn" onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu" aria-expanded={open} aria-label="Account menu"
        >
          <span className="avatar" style={{ width: 36, height: 36, fontSize: 13 }}>{initialsOf(user)}</span>
          <span className="profile-meta" style={{ textAlign: "left", lineHeight: 1.2 }}>
            <span style={{ display: "block", fontSize: 13.5, fontWeight: 700 }}>{fullName}</span>
            <span style={{ display: "block", fontSize: 12, color: "var(--text-3)", textTransform: "capitalize" }}>{role}</span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="profile-meta" style={{ display: "flex", color: "var(--text-3)" }}>
            <ChevronDown size={16} />
          </motion.span>
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              className="menu-pop" role="menu"
              initial={{ opacity: 0, scale: 0.96, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 10px 14px" }}>
                <span className="avatar" style={{ width: 48, height: 48, fontSize: 16 }}>{initialsOf(user)}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fullName}</div>
                  <div style={{ fontSize: 12.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.email}</div>
                  <span className="dx-chip dx-chip-muted" style={{ height: 22, marginTop: 6, textTransform: "capitalize" }}>{role}</span>
                </div>
              </div>
              <div style={{ height: 1, background: "var(--line)", margin: "0 4px 6px" }} />
              <button type="button" role="menuitem" className="menu-item" onClick={() => navigate(area.profile)}>
                <UserRound size={18} /> My profile
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => navigate("/auth/continue?step=select")}>
                <ArrowLeftRight size={18} /> Switch organization
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => setPreference(dark ? "light" : "dark")}>
                {dark ? <Sun size={18} /> : <Moon size={18} />} {dark ? "Light mode" : "Dark mode"}
              </button>
              <div style={{ height: 1, background: "var(--line)", margin: "6px 4px" }} />
              <button type="button" role="menuitem" className="menu-item danger" onClick={endSession}>
                <LogOut size={18} /> Sign out
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
