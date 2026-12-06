// Shared building blocks for list / table pages (Partnership, Contacts, …).
import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Clock, Search, X } from "lucide-react";
import { Aurora, DrawCheck } from "./PremiumUI";

export { Aurora };

/** Page title row: gradient icon badge, shining title, subtitle, right-hand slot. */
export function PageHeader({ icon: Icon, title, subtitle, children }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: -12, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="tw-relative tw-z-10 tw-mb-5 tw-flex tw-flex-wrap tw-items-center tw-justify-between tw-gap-4"
        >
            <div className="tw-flex tw-items-center tw-gap-4">
                {Icon && (
                    <motion.span
                        initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
                        animate={{ scale: 1, rotate: 0, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
                        className="dx-float tw-flex tw-h-12 tw-w-12 tw-shrink-0 tw-items-center tw-justify-center tw-rounded-2xl tw-text-white"
                        style={{ background: "linear-gradient(135deg,#0a6cff,#7c5cff)", boxShadow: "0 14px 30px -12px rgba(10,108,255,.85), inset 0 1px 0 rgba(255,255,255,.3)" }}
                    >
                        <Icon size={22} />
                    </motion.span>
                )}
                <div>
                    <h1 className="dx-gradient-text tw-text-[26px] tw-font-extrabold tw-leading-tight tw-tracking-tight">{title}</h1>
                    {subtitle && <p className="dx-text-2 tw-text-[13.5px]">{subtitle}</p>}
                </div>
            </div>
            {children}
        </motion.div>
    );
}

/** Pill tabs with a sliding highlight. `layoutId` must be unique per page. */
export function PageTabs({ tabs, active, onChange, layoutId = "page-tabs" }) {
    return (
        <div role="tablist" className="tw-relative tw-inline-flex tw-gap-1 tw-rounded-2xl tw-p-1.5" style={{ background: "var(--surface-3)", border: "1px solid var(--line)" }}>
            {tabs.map(({ id, label, icon: Icon }) => {
                const on = active === id;
                return (
                    <button
                        key={id}
                        role="tab"
                        aria-selected={on}
                        onClick={() => onChange(id)}
                        className="tw-relative tw-flex tw-h-9 tw-items-center tw-gap-2 tw-rounded-xl tw-px-4 tw-text-[13.5px] tw-font-semibold tw-outline-none focus-visible:tw-ring-2 focus-visible:tw-ring-[var(--brand)]"
                        style={{ color: on ? "var(--brand)" : "var(--text-2)", transition: "color .2s" }}
                    >
                        {on && (
                            <motion.span
                                layoutId={layoutId}
                                className="tw-absolute tw-inset-0 tw-rounded-xl"
                                style={{ background: "var(--surface)", boxShadow: "0 2px 8px -2px rgba(0,0,0,.2), 0 0 0 1px var(--line)" }}
                                transition={{ type: "spring", stiffness: 440, damping: 34 }}
                            />
                        )}
                        <span className="tw-relative tw-flex tw-items-center tw-gap-2">
                            {Icon && <Icon size={15} />}
                            {label}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

/** Search input with leading icon and clear button. */
export function SearchField({ value, onChange, placeholder = "Search…", className = "" }) {
    return (
        <div className={`tw-group tw-relative ${className}`}>
            <Search size={16} className="dx-text-3 tw-pointer-events-none tw-absolute tw-left-3.5 tw-top-1/2 -tw-translate-y-1/2 tw-transition-colors group-focus-within:tw-text-[var(--brand)]" />
            <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="dx-input"
                style={{ paddingLeft: 40, paddingRight: value ? 38 : 14 }}
            />
            <AnimatePresence>
                {value && (
                    <motion.button
                        type="button"
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        onClick={() => onChange("")}
                        aria-label="Clear search"
                        className="dx-text-3 tw-absolute tw-right-2.5 tw-top-1/2 -tw-translate-y-1/2 tw-rounded-lg tw-p-1.5 hover:tw-bg-[var(--surface-3)]"
                    >
                        <X size={14} />
                    </motion.button>
                )}
            </AnimatePresence>
        </div>
    );
}

const GRADS = [
    ["#0a6cff", "#22d3ee"],
    ["#7c5cff", "#c084fc"],
    ["#059669", "#34d399"],
    ["#f97316", "#fbbf24"],
    ["#e11d48", "#fb7185"],
    ["#0ea5e9", "#6366f1"],
];

/** Initials avatar with a stable gradient per name. */
export function Avatar({ name = "", src, size = 40, rounded = "tw-rounded-xl" }) {
    const initials = name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join("");
    const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
    const [a, b] = GRADS[hash % GRADS.length];
    if (src) return <img src={src} alt={name} className={`tw-shrink-0 tw-object-cover ${rounded}`} style={{ width: size, height: size }} />;
    return (
        <span
            className={`tw-flex tw-shrink-0 tw-items-center tw-justify-center tw-font-bold tw-text-white ${rounded}`}
            style={{ width: size, height: size, fontSize: size * 0.36, background: `linear-gradient(135deg, ${a}, ${b})`, boxShadow: `0 8px 16px -10px ${a}` }}
        >
            {initials || "?"}
        </span>
    );
}

/** Verified / pending / suspended chip. */
export function StatusBadge({ status }) {
    const s = (status || "").toLowerCase();
    const label = s ? s.charAt(0).toUpperCase() + s.slice(1) : "—";
    if (s === "verified")
        return (
            <span className="dx-chip dx-chip-ok">
                <DrawCheck size={12} />
                {label}
            </span>
        );
    if (s === "pending")
        return (
            <span className="dx-chip dx-chip-warn">
                <Clock size={12} />
                {label}
            </span>
        );
    if (s === "suspended") return <span className="dx-chip dx-chip-bad">{label}</span>;
    return <span className="dx-chip dx-chip-muted">{label}</span>;
}

/** Friendly empty state with a floating, orbiting illustration. */
export function EmptyState({ icon: Icon, title, text, children }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="tw-flex tw-flex-col tw-items-center tw-justify-center tw-px-6 tw-py-14 tw-text-center"
        >
            <span className="tw-relative tw-mb-5 tw-flex tw-h-20 tw-w-20 tw-items-center tw-justify-center">
                <span className="dx-orbit tw-absolute -tw-inset-3 tw-rounded-full" />
                <span className="dx-pulse-ring tw-absolute tw-inset-2 tw-rounded-full" style={{ background: "var(--brand)", opacity: 0.12 }} />
                <span className="dx-icon-box dx-float tw-h-20 tw-w-20 tw-rounded-3xl" style={{ boxShadow: "0 18px 30px -18px var(--brand)" }}>
                    <Icon size={32} />
                </span>
            </span>
            <h3 className="dx-title tw-text-base tw-font-bold">{title}</h3>
            {text && <p className="dx-text-3 tw-mt-1 tw-max-w-sm tw-text-[13px]">{text}</p>}
            {children && <div className="tw-mt-5">{children}</div>}
        </motion.div>
    );
}

export function ErrorBanner({ children }) {
    return (
        <AnimatePresence initial={false}>
            {children && (
                <motion.div
                    role="alert"
                    initial={{ opacity: 0, height: 0, x: -12 }}
                    animate={{ opacity: 1, height: "auto", x: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    className="tw-overflow-hidden"
                >
                    <div className="tw-mb-4 tw-flex tw-items-center tw-gap-3 tw-rounded-xl tw-px-4 tw-py-3" style={{ background: "var(--bad-soft)", color: "var(--bad)", border: "1px solid var(--bad)" }}>
                        <AlertCircle size={18} className="tw-shrink-0" />
                        <p className="tw-text-sm tw-font-medium">{children}</p>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

export function SkeletonRows({ n = 4, className = "" }) {
    return (
        <div className={`tw-space-y-3 ${className}`}>
            {Array.from({ length: n }, (_, i) => (
                <div key={i} className="dx-card tw-flex tw-items-center tw-gap-4 tw-p-4">
                    <div className="dx-skel tw-h-11 tw-w-11 tw-shrink-0" style={{ animationDelay: `${i * 0.12}s` }} />
                    <div className="tw-flex-1 tw-space-y-2">
                        <div className="dx-skel tw-h-3.5 tw-w-1/3" style={{ animationDelay: `${i * 0.12}s` }} />
                        <div className="dx-skel tw-h-3 tw-w-1/5" style={{ animationDelay: `${i * 0.12 + 0.1}s` }} />
                    </div>
                    <div className="dx-skel tw-h-6 tw-w-20" style={{ animationDelay: `${i * 0.12}s` }} />
                </div>
            ))}
        </div>
    );
}
