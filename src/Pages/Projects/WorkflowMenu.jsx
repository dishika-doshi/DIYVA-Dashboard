import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ClipboardCheck, Grid3x3, Wind, Workflow as WorkflowIcon } from "lucide-react";
import { useActiveProject } from "../Engineering/useActiveProject";

// Each option opens that project's screen. QRF / Wind / Purlin screens work on the "active project",
// so the project is made active first and then the screen is opened.
const OPTIONS = [
  { id: "qrf", label: "QRF Frontend", hint: "Review & approve QRF", icon: ClipboardCheck, to: () => "/qrf" },
  { id: "wind", label: "Wind Output", hint: "Wind load runs", icon: Wind, to: () => "/wind-screen" },
  { id: "purlin", label: "Purlin / Girt", hint: "Purlin & girt designs", icon: Grid3x3, to: () => "/purlin-girt" },
];

const MENU_W = 220;
const MENU_H = OPTIONS.length * 42 + 10; // matches .wf-item height + .wf-menu padding

export default function WorkflowMenu({ project }) {
  const navigate = useNavigate();
  const { select } = useActiveProject();
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const [pos, setPos] = useState(null); // null = closed

  const close = useCallback(() => setPos(null), []);

  const toggle = () => {
    if (pos) return close();
    const r = btnRef.current.getBoundingClientRect();
    const up = r.bottom + MENU_H + 12 > window.innerHeight && r.top > MENU_H + 12;
    setPos({
      up,
      // flip above the button when there is no room below; otherwise clamp so the menu always stays on screen
      top: up ? r.top - 8 : Math.max(12, Math.min(r.bottom + 8, window.innerHeight - MENU_H - 12)),
      left: Math.max(12, Math.min(r.right - MENU_W, window.innerWidth - MENU_W - 12)),
    });
  };

  useEffect(() => {
    if (!pos) return undefined;
    const onDown = (e) => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return;
      close();
    };
    const onKey = (e) => {
      if (e.key === "Escape") { close(); btnRef.current?.focus(); }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const items = [...(menuRef.current?.querySelectorAll("[role=menuitem]") || [])];
        const i = items.indexOf(document.activeElement);
        const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
        items[next]?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [pos, close]);

  useEffect(() => {
    if (pos) menuRef.current?.querySelector("[role=menuitem]")?.focus();
  }, [pos]);

  const open = (opt) => {
    close();
    select(project);
    navigate(opt.to(project));
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`wf-btn ${pos ? "is-open" : ""}`}
        aria-haspopup="menu"
        aria-expanded={!!pos}
        aria-label={`Open workflow for ${project.project_name}`}
        onClick={toggle}
      >
        <WorkflowIcon size={15} />
        Workflow
        <ChevronDown size={15} className="wf-chev" />
      </button>

      {createPortal(
        <AnimatePresence>
          {pos && (
            <motion.div
              ref={menuRef}
              role="menu"
              aria-label={`Workflow for ${project.project_name}`}
              className="wf-menu"
              style={{ top: pos.top, left: pos.left, width: MENU_W, transform: pos.up ? "translateY(-100%)" : undefined }}
              initial={{ opacity: 0, y: pos.up ? 6 : -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {OPTIONS.map((o) => (
                <button key={o.id} type="button" role="menuitem" className="wf-item" onClick={() => open(o)}>
                  <span className="wf-ico"><o.icon size={15} /></span>
                  <span className="wf-text">
                    <b>{o.label}</b>
                    <small>{o.hint}</small>
                  </span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
