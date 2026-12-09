import { useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useRecoilValue } from "recoil";
import { userRoleState, userAccountState, userPermissionsState } from "../../State/User";
import { getAccessibleRoutes } from "../../Config/routeConfig";
import { NAV_SECTIONS, isNavActive } from "./navItems";
import "../../Styles/shell.css";

const EASE = [0.22, 1, 0.36, 1];

/**
 * Collapsible left navigation.
 *  - desktop: 216px, or a 68px icon rail when `collapsed` (labels appear as tooltips)
 *  - mobile: slides in as a drawer controlled by `mobileOpen`
 */
export default function EngineeringSidebar({ collapsed, onToggleCollapse, isMobile, mobileOpen, onCloseMobile }) {
  const navigate = useNavigate();
  const location = useLocation();
  const role = useRecoilValue(userRoleState);
  const account = useRecoilValue(userAccountState);
  const permissions = useRecoilValue(userPermissionsState);
  const [tip, setTip] = useState(null);

  // Only show screens this user may open (same rule the router applies).
  const accessiblePaths = useMemo(
    () => getAccessibleRoutes(account, role, permissions).map((r) => r.path),
    [account, role, permissions]
  );

  const rail = !isMobile && collapsed;
  const width = isMobile ? 260 : rail ? 68 : 216;

  const sections = NAV_SECTIONS
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.path || accessiblePaths.includes(i.path)) }))
    .filter((s) => s.items.length > 0);

  const go = (item) => {
    if (!item.path) return;
    navigate(item.path);
    if (isMobile) onCloseMobile();
  };

  const showTip = (e, label) => {
    if (!rail) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ label, top: r.top + r.height / 2, left: r.right + 14 });
  };

  const body = (
    <motion.aside
      className="sidebar"
      data-collapsed={rail}
      aria-label="Main navigation"
      initial={false}
      animate={isMobile ? { x: mobileOpen ? 0 : -width - 8 } : { width }}
      transition={{ duration: 0.34, ease: EASE }}
      style={{
        width,
        minWidth: isMobile ? width : undefined,
        ...(isMobile ? { position: "fixed", top: 0, bottom: 0, left: 0, zIndex: 90, paddingTop: 0 } : {}),
      }}
    >
      <div className="sidebar-scroll" onScroll={() => setTip(null)}>
        {sections.map((section, si) => (
          <div className="nav-section" key={section.id}>
            {rail ? (
              si > 0 && <div className="nav-section-rule" />
            ) : (
              <div className="nav-section-title">{section.title}</div>
            )}
            <div className="nav-list">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item, location.pathname);
                const planned = !item.path;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="nav-item"
                    onClick={() => go(item)}
                    disabled={planned}
                    aria-current={active ? "page" : undefined}
                    aria-label={item.label}
                    title={rail ? undefined : planned ? `${item.label} (coming soon)` : undefined}
                    onMouseEnter={(e) => showTip(e, planned ? `${item.label} · coming soon` : item.label)}
                    onMouseLeave={() => setTip(null)}
                    onFocus={(e) => showTip(e, item.label)}
                    onBlur={() => setTip(null)}
                  >
                    {active && <motion.span layoutId="nav-active-pill" className="nav-active-pill" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                    <Icon size={18} strokeWidth={active ? 2.2 : 1.9} className="nav-icon" style={{ position: "relative" }} />
                    {!rail && <span className="nav-label">{item.label}</span>}
                    {!rail && planned && <span className="nav-soon">Soon</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {!isMobile && (
        <div className="sidebar-foot">
          <button
            type="button"
            className="nav-item"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            onMouseEnter={(e) => showTip(e, "Expand sidebar")}
            onMouseLeave={() => setTip(null)}
          >
            {collapsed ? <PanelLeftOpen size={20} className="nav-icon" /> : <PanelLeftClose size={20} className="nav-icon" />}
            {!rail && <span className="nav-label">Collapse sidebar</span>}
          </button>
        </div>
      )}

      <AnimatePresence>
        {tip && rail && (
          <motion.div
            key={tip.label}
            className="nav-tip"
            initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ top: tip.top, left: tip.left, translateY: "-50%" }}
          >
            {tip.label}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );

  if (!isMobile) return body;

  return (
    <>
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="scrim"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onCloseMobile}
            style={{ position: "fixed", inset: 0, background: "rgba(4,14,12,.5)", backdropFilter: "blur(2px)", zIndex: 80 }}
          />
        )}
      </AnimatePresence>
      {body}
    </>
  );
}
