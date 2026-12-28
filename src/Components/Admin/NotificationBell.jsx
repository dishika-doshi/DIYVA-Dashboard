import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useRecoilState } from "recoil";
import { Bell, BellOff, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { notificationsState, unreadNotificationsCountState } from "../../State/Notifications";
import { deleteNotification, listNotifications, markAllNotificationsRead, markNotificationRead, notificationTarget } from "../../Services/notificationApi";
import { timeAgo } from "../../Utils/adminFormat";
import "../../Styles/admin.css";

const REFRESH_MS = 60000;
const isUnread = (n) => n.status !== "read";

/** Top bar bell. The socket service adds live notifications to the same state. */
export default function NotificationBell({ base }) {
  const navigate = useNavigate();
  const [items, setItems] = useRecoilState(notificationsState);
  const [unread, setUnread] = useRecoilState(unreadNotificationsCountState);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const wrap = useRef(null);

  const show = useCallback((list) => {
    setItems(list);
    setUnread(list.filter(isUnread).length);
  }, [setItems, setUnread]);

  const load = useCallback(async () => {
    try {
      show(await listNotifications());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [show]);

  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    load();
    const onDown = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, load]);

  // The list changes at once and is put back if the request fails.
  const change = async (next, request) => {
    const before = items;
    show(next);
    try {
      await request();
    } catch (e) {
      show(before);
      toast.error(e.message);
    }
  };
  const openItem = (n) => {
    if (isUnread(n)) change(items.map((x) => (x.id === n.id ? { ...x, status: "read" } : x)), () => markNotificationRead(n.id));
    const target = notificationTarget(n, base);
    if (target) { setOpen(false); navigate(target); }
  };

  return (
    <div ref={wrap} style={{ position: "relative" }}>
      <button type="button" className="icon-btn" style={{ position: "relative" }} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
        <motion.span key={unread} style={{ display: "flex", transformOrigin: "50% 0" }} animate={unread ? { rotate: [0, 14, -11, 7, -4, 0] } : {}} transition={{ duration: 0.7 }}><Bell size={20} /></motion.span>
        <AnimatePresence>
          {unread > 0 && <motion.span className="ad-bell-badge" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 480, damping: 22 }}>{unread > 99 ? "99+" : unread}</motion.span>}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.section
            className="menu-pop ad-notes" aria-label="Notifications"
            initial={{ opacity: 0, scale: 0.96, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -4 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="ad-row" style={{ justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--line)" }}>
              <b style={{ color: "var(--text)", fontSize: 15 }}>Notifications</b>
              {unread > 0 && <button type="button" className="ad-link" style={{ fontSize: 13 }} onClick={() => change(items.map((n) => ({ ...n, status: "read" })), markAllNotificationsRead)}>Mark all as read</button>}
            </div>
            <div className="ad-notes-list thin-scroll">
              {error && <p role="alert" className="ad-field-error" style={{ padding: "6px 10px" }}>{error}</p>}
              {!items.length && !error && (
                <div className="ad-state" style={{ padding: "30px 16px" }}><span className="ad-tile"><BellOff size={21} /></span><h3>You're all caught up</h3></div>
              )}
              <AnimatePresence initial={false}>
                {items.map((n) => (
                  <motion.div key={n.id} layout="position" exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.22 }} className="ad-note" data-unread={isUnread(n)}>
                    <button type="button" className="ad-note-main" onClick={() => openItem(n)}>
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: "var(--text)" }}>{n.title}{isUnread(n) && <span className="tw-sr-only"> (unread)</span>}</span>
                        <span style={{ display: "block", fontSize: 13, lineHeight: 1.45, color: "var(--text-2)" }}>{n.message}</span>
                        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{timeAgo(n.created_at)}</span>
                      </span>
                    </button>
                    <button type="button" className="ad-icon-btn danger" style={{ margin: "8px 6px 0 0" }} aria-label={`Delete notification: ${n.title}`} onClick={() => change(items.filter((x) => x.id !== n.id), () => deleteNotification(n.id))}><Trash2 size={15} /></button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
