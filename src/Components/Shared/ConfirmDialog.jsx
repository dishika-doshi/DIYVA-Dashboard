import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Archive, ArchiveRestore, Loader2, Trash2 } from "lucide-react";

const TONES = {
    bad: { bg: "var(--bad-soft)", fg: "var(--bad)", btn: "#ef4444", Icon: Trash2 },
    warn: { bg: "var(--warn-soft)", fg: "var(--warn)", btn: "#f59e0b", Icon: Archive },
    ok: { bg: "var(--ok-soft)", fg: "var(--ok)", btn: "#22b85f", Icon: ArchiveRestore },
    alert: { bg: "var(--warn-soft)", fg: "var(--warn)", btn: "#f59e0b", Icon: AlertTriangle },
};

/**
 * Themed replacement for the old white confirm modals.
 * tone: "bad" (delete) | "warn" (archive) | "ok" (restore)
 */
export default function ConfirmDialog({ open, title, children, confirmLabel = "Confirm", tone = "bad", icon, loading = false, onConfirm, onCancel }) {
    const t = TONES[tone] || TONES.bad;
    const Icon = icon || t.Icon;

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => e.key === "Escape" && !loading && onCancel?.();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, loading, onCancel]);

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    className="tw-fixed tw-inset-0 tw-z-999 tw-flex tw-items-center tw-justify-center tw-p-4"
                    style={{ background: "rgba(8,14,28,.55)", backdropFilter: "blur(6px)" }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onMouseDown={(e) => e.target === e.currentTarget && !loading && onCancel?.()}
                >
                    <motion.div
                        role="alertdialog"
                        aria-modal="true"
                        aria-label={title}
                        initial={{ opacity: 0, y: 18, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.98 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="dx-card"
                        style={{ width: "100%", maxWidth: 440, padding: 24, boxShadow: "var(--shadow-pop)" }}
                    >
                        <div style={{ display: "flex", gap: 16 }}>
                            <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 46, height: 46, borderRadius: 16, flexShrink: 0, background: t.bg, color: t.fg }}>
                                <Icon size={21} />
                            </span>
                            <div style={{ minWidth: 0 }}>
                                <h3 className="dx-title" style={{ fontSize: 17, fontWeight: 700 }}>{title}</h3>
                                <div className="dx-text-2" style={{ marginTop: 6, fontSize: 14, lineHeight: 1.55 }}>{children}</div>
                            </div>
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 22 }}>
                            <button type="button" onClick={onCancel} disabled={loading} className="dx-btn dx-btn-ghost">
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={onConfirm}
                                disabled={loading}
                                className="dx-btn"
                                style={{ background: t.btn, color: "#fff", minWidth: 120, boxShadow: `0 8px 18px -10px ${t.btn}` }}
                            >
                                {loading ? <Loader2 size={16} className="dx-spin" /> : null}
                                {confirmLabel}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
