// Shared building blocks for the Projects and Deals pages (built on the dx-* theme).
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, ChevronsUpDown } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Stat cards                                                         */
/* ------------------------------------------------------------------ */

const TONES = {
    brand: { bg: "var(--brand-soft)", fg: "var(--brand)" },
    ok: { bg: "var(--ok-soft)", fg: "var(--ok)" },
    warn: { bg: "var(--warn-soft)", fg: "var(--warn)" },
    bad: { bg: "var(--bad-soft)", fg: "var(--bad)" },
};

export function StatCard({ icon: Icon, label, value, tone = "brand", index = 0, compact = false }) {
    const t = TONES[tone] || TONES.brand;
    return (
        <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 * index, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className={`dx-card tw-flex tw-items-center ${compact ? "tw-gap-3 tw-px-3.5 tw-py-2.5" : "tw-gap-3.5 tw-p-4"}`}
        >
            <span className={`tw-flex tw-shrink-0 tw-items-center tw-justify-center ${compact ? "tw-h-9 tw-w-9 tw-rounded-[10px]" : "tw-h-11 tw-w-11 tw-rounded-xl"}`} style={{ background: t.bg, color: t.fg }}>
                <Icon size={compact ? 18 : 20} />
            </span>
            <div className="tw-min-w-0">
                <p className="dx-text-3 tw-truncate tw-text-xs tw-font-semibold tw-uppercase tw-tracking-wide">{label}</p>
                <p className={`dx-title tw-font-bold tw-leading-tight ${compact ? "tw-text-xl" : "tw-text-2xl"}`}>{value}</p>
            </div>
        </motion.div>
    );
}

export function StatGrid({ children, compact = false }) {
    return <div className={`${compact ? "" : "tw-mb-5 "}tw-grid tw-grid-cols-2 tw-gap-3 lg:tw-grid-cols-4`}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/*  Status + progress                                                  */
/* ------------------------------------------------------------------ */

/** Maps free-text statuses ("In Progress", "Completed", "On Hold"…) to the chip colours. */
export function toneForStatus(status = "") {
    const s = String(status).toLowerCase();
    if (/complete|finish|done|won|verified|approved/.test(s)) return "ok";
    if (/delay|overdue|lost|reject|cancel|suspend/.test(s)) return "bad";
    if (/hold|pending|wait|review|draft/.test(s)) return "warn";
    if (/progress|active|ongoing|open/.test(s)) return "brand";
    return "muted";
}

export function StatusChip({ status, children }) {
    const tone = toneForStatus(status);
    const cls = tone === "ok" ? "dx-chip-ok" : tone === "bad" ? "dx-chip-bad" : tone === "warn" ? "dx-chip-warn" : tone === "muted" ? "dx-chip-muted" : "";
    return <span className={`dx-chip ${cls}`}>{children ?? status ?? "—"}</span>;
}

export function ProgressBar({ value = 0, status, width = 120, showLabel = true }) {
    const pct = Math.max(0, Math.min(100, Number(value) || 0));
    const tone = toneForStatus(status);
    const color = pct >= 100 || tone === "ok" ? "var(--ok)" : tone === "bad" ? "var(--bad)" : tone === "warn" ? "var(--warn)" : "var(--brand)";
    return (
        <div className="tw-flex tw-items-center tw-gap-2.5" style={{ minWidth: width }}>
            <div className="tw-h-2 tw-flex-1 tw-overflow-hidden tw-rounded-full" style={{ background: "var(--surface-3)", minWidth: width - 44 }}>
                <motion.div
                    className="tw-h-full tw-rounded-full"
                    style={{ background: color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
            </div>
            {showLabel && <span className="dx-text-2 tw-w-9 tw-text-right tw-text-xs tw-font-semibold">{pct}%</span>}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/*  Toolbar + table shell                                              */
/* ------------------------------------------------------------------ */

export function Toolbar({ children, compact = false }) {
    return (
        <div className={`dx-card tw-flex tw-flex-wrap tw-items-center tw-gap-3 ${compact ? "tw-p-2" : "tw-mb-4 tw-p-3"}`}>{children}</div>
    );
}

/**
 * Custom dropdown (replaces the native <select>).
 * Same API as before: pass <option value="x">Label</option> children and an
 * onChange that receives { target: { value } }, so existing callers keep working.
 */
export function SelectField({ value, onChange, children, label, className = "", id, align = "right", width = 260 }) {
    const uid = useId();
    const btnId = id || `sf-${uid}`;
    const wrapRef = useRef(null);
    const listRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);

    const options = useMemo(
        () =>
            React.Children.toArray(children)
                .filter((c) => c && c.type === "option")
                .map((c) => ({ value: String(c.props.value ?? ""), label: c.props.children, disabled: !!c.props.disabled })),
        [children]
    );
    const selectedIndex = options.findIndex((o) => o.value === String(value));
    const selected = options[selectedIndex];

    // close on outside click / Esc
    useEffect(() => {
        if (!open) return;
        const onDown = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, [open]);

    useEffect(() => {
        if (open) setActive(selectedIndex >= 0 ? selectedIndex : 0);
    }, [open, selectedIndex]);

    // keep the highlighted item in view
    useEffect(() => {
        if (!open || active < 0) return;
        listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
    }, [active, open]);

    const choose = (opt) => {
        if (!opt || opt.disabled) return;
        onChange?.({ target: { value: opt.value } });
        setOpen(false);
        wrapRef.current?.querySelector("button")?.focus();
    };

    const onKeyDown = (e) => {
        if (!open) {
            if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
                e.preventDefault();
                setOpen(true);
            }
            return;
        }
        if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(options.length - 1, i + 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
        } else if (e.key === "Home") {
            e.preventDefault();
            setActive(0);
        } else if (e.key === "End") {
            e.preventDefault();
            setActive(options.length - 1);
        } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            choose(options[active]);
        } else if (e.key === "Tab") {
            setOpen(false);
        }
    };

    return (
        <div ref={wrapRef} className={`tw-relative ${className}`} onKeyDown={onKeyDown}>
            <button
                id={btnId}
                type="button"
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={`${btnId}-list`}
                onClick={() => setOpen((o) => !o)}
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    height: 40,
                    minWidth: 200,
                    padding: "0 12px 0 14px",
                    borderRadius: 12,
                    border: `1px solid ${open ? "var(--brand)" : "var(--line-strong)"}`,
                    background: "var(--surface)",
                    boxShadow: open ? "0 0 0 3px var(--brand-ring)" : "none",
                    cursor: "pointer",
                    textAlign: "left",
                    whiteSpace: "nowrap",
                    transition: "border-color .2s, box-shadow .2s",
                }}
            >
                {label && (
                    <>
                        <span className="dx-text-3" style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", flexShrink: 0 }}>
                            {label}
                        </span>
                        <span aria-hidden="true" style={{ width: 1, height: 16, background: "var(--line-strong)", flexShrink: 0 }} />
                    </>
                )}
                <span className="dx-title" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontSize: 13.5, fontWeight: 600 }}>
                    {selected ? selected.label : "Select…"}
                </span>
                <ChevronDown size={16} className="dx-text-3" style={{ flexShrink: 0, transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
            </button>

            <AnimatePresence>
                {open && (
                    <motion.ul
                        ref={listRef}
                        id={`${btnId}-list`}
                        role="listbox"
                        aria-labelledby={btnId}
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                        className={`dx-pop dx-scroll tw-absolute tw-z-100 tw-overflow-y-auto ${align === "right" ? "tw-right-0" : "tw-left-0"}`}
                        style={{ top: "calc(100% + 8px)", minWidth: Math.max(width, 200), maxHeight: 400, padding: 6, margin: 0, listStyle: "none", transformOrigin: align === "right" ? "top right" : "top left" }}
                    >
                        {options.map((o, i) => {
                            const isSel = i === selectedIndex;
                            const isAct = i === active;
                            return (
                                <li
                                    key={o.value}
                                    role="option"
                                    aria-selected={isSel}
                                    aria-disabled={o.disabled || undefined}
                                    onMouseEnter={() => setActive(i)}
                                    onClick={() => choose(o)}
                                    className="tw-flex tw-cursor-pointer tw-items-center tw-gap-2.5 tw-rounded-lg tw-px-3 tw-text-[13.5px]"
                                    style={{
                                        height: 38,
                                        background: isAct ? "var(--surface-3)" : "transparent",
                                        color: isSel ? "var(--brand)" : "var(--text)",
                                        fontWeight: isSel ? 600 : 500,
                                        opacity: o.disabled ? 0.45 : 1,
                                    }}
                                >
                                    <span className="tw-flex-1 tw-truncate">{o.label}</span>
                                    {isSel && <Check size={15} className="tw-shrink-0" />}
                                </li>
                            );
                        })}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/*  SortMenu: pick a field, then an order (replaces the flat "Sort by" list) */
/* ------------------------------------------------------------------ */

const ORDER_LABELS = {
    date: { asc: "Oldest first", desc: "Newest first", ascHint: "Old → New", descHint: "New → Old" },
    text: { asc: "A → Z", desc: "Z → A", ascHint: "A → Z", descHint: "Z → A" },
    number: { asc: "Low → High", desc: "High → Low", ascHint: "Low → High", descHint: "High → Low" },
};

/**
 * options: [{ key, label, icon, kind: "date" | "text" | "number", defaultDirection? }]
 * value:   { key, direction: "asc" | "desc" }
 * onChange({ key, direction })
 */
export function SortMenu({ options, value, onChange, align = "right" }) {
    const uid = useId();
    const wrapRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [focusIdx, setFocusIdx] = useState(0);

    const current = options.find((o) => o.key === value.key) || options[0];
    const labels = ORDER_LABELS[current.kind || "text"];
    const dirName = value.direction === "asc" ? labels.asc : labels.desc;

    useEffect(() => {
        if (!open) return;
        const onDown = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
        const onKey = (e) => e.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    useEffect(() => {
        if (open) setFocusIdx(Math.max(0, options.findIndex((o) => o.key === value.key)));
    }, [open, options, value.key]);

    const pickField = (opt) => {
        if (opt.key === value.key) return;
        const kind = opt.kind || "text";
        onChange({ key: opt.key, direction: opt.defaultDirection || (kind === "date" ? "desc" : "asc") });
    };

    const onListKey = (e) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setFocusIdx((i) => Math.min(options.length - 1, i + 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setFocusIdx((i) => Math.max(0, i - 1));
        } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            pickField(options[focusIdx]);
        }
    };

    const CurrentIcon = current.icon || ArrowUpDown;
    const DirIcon = value.direction === "asc" ? ArrowUp : ArrowDown;

    return (
        <div ref={wrapRef} style={{ position: "relative" }}>
            {/* Trigger */}
            <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-controls={`${uid}-panel`}
                onClick={() => setOpen((o) => !o)}
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    height: 42,
                    padding: "0 12px 0 6px",
                    borderRadius: 14,
                    border: `1px solid ${open ? "var(--brand)" : "var(--line-strong)"}`,
                    background: "var(--surface)",
                    boxShadow: open ? "0 0 0 3px var(--brand-ring)" : "none",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    transition: "border-color .2s, box-shadow .2s",
                }}
            >
                <span
                    aria-hidden="true"
                    style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 30, height: 30, borderRadius: 10, background: "var(--brand-soft)", color: "var(--brand)" }}
                >
                    <ArrowUpDown size={15} />
                </span>
                <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.15 }}>
                    <span className="dx-text-3" style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".09em", textTransform: "uppercase" }}>Sort by</span>
                    <span className="dx-title" style={{ fontSize: 13.5, fontWeight: 600 }}>{current.label}</span>
                </span>
                <span className="dx-chip" style={{ marginLeft: 2, display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <DirIcon size={12} />
                    {dirName}
                </span>
                <ChevronDown size={16} className="dx-text-3" style={{ transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
            </button>

            {/* Panel */}
            <AnimatePresence>
                {open && (
                    <motion.div
                        id={`${uid}-panel`}
                        role="dialog"
                        aria-label="Sort options"
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="dx-pop"
                        style={{
                            position: "absolute",
                            top: "calc(100% + 8px)",
                            [align === "right" ? "right" : "left"]: 0,
                            zIndex: 100,
                            width: 300,
                            padding: 12,
                            transformOrigin: align === "right" ? "top right" : "top left",
                        }}
                    >
                        <p className="dx-label" style={{ padding: "2px 6px 8px" }}>Sort by</p>

                        <div role="listbox" aria-label="Sort field" tabIndex={0} onKeyDown={onListKey} style={{ display: "flex", flexDirection: "column", gap: 2, outline: "none" }}>
                            {options.map((o, i) => {
                                const Icon = o.icon || ArrowUpDown;
                                const sel = o.key === value.key;
                                const foc = i === focusIdx;
                                return (
                                    <button
                                        key={o.key}
                                        type="button"
                                        role="option"
                                        aria-selected={sel}
                                        onMouseEnter={() => setFocusIdx(i)}
                                        onClick={() => pickField(o)}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 12,
                                            width: "100%",
                                            padding: "8px 10px",
                                            borderRadius: 12,
                                            textAlign: "left",
                                            cursor: "pointer",
                                            background: sel ? "var(--brand-soft)" : foc ? "var(--surface-3)" : "transparent",
                                            border: `1px solid ${sel ? "var(--brand-ring)" : "transparent"}`,
                                            transition: "background .15s",
                                        }}
                                    >
                                        <span
                                            aria-hidden="true"
                                            style={{
                                                display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: 10, flexShrink: 0,
                                                background: sel ? "var(--brand-grad)" : "var(--surface-3)",
                                                color: sel ? "#fff" : "var(--text-2)",
                                            }}
                                        >
                                            <Icon size={16} />
                                        </span>
                                        <span style={{ flex: 1, minWidth: 0 }}>
                                            <span className="dx-title" style={{ display: "block", fontSize: 13.5, fontWeight: sel ? 700 : 600 }}>{o.label}</span>
                                            {o.hint && <span className="dx-text-3" style={{ display: "block", fontSize: 11.5 }}>{o.hint}</span>}
                                        </span>
                                        {sel && <Check size={16} style={{ color: "var(--brand)", flexShrink: 0 }} />}
                                    </button>
                                );
                            })}
                        </div>

                        <div style={{ height: 1, background: "var(--line)", margin: "12px 0" }} />

                        <p className="dx-label" style={{ padding: "0 6px 8px" }}>Order</p>
                        <div
                            role="radiogroup"
                            aria-label="Sort order"
                            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, padding: 4, borderRadius: 14, background: "var(--surface-3)" }}
                        >
                            {[
                                { dir: "asc", Icon: ArrowUp, text: labels.asc },
                                { dir: "desc", Icon: ArrowDown, text: labels.desc },
                            ].map(({ dir, Icon, text }) => {
                                const on = value.direction === dir;
                                return (
                                    <button
                                        key={dir}
                                        type="button"
                                        role="radio"
                                        aria-checked={on}
                                        onClick={() => {
                                            onChange({ key: value.key, direction: dir });
                                            setOpen(false);
                                        }}
                                        style={{
                                            display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 36, borderRadius: 10, cursor: "pointer",
                                            fontSize: 13, fontWeight: 600,
                                            background: on ? "var(--surface)" : "transparent",
                                            color: on ? "var(--brand)" : "var(--text-2)",
                                            boxShadow: on ? "var(--shadow-card)" : "none",
                                            transition: "all .15s",
                                        }}
                                    >
                                        <Icon size={14} />
                                        {text}
                                    </button>
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/*  Segmented control (sliding highlight)                              */
/* ------------------------------------------------------------------ */

/** options: [{ value, label, icon?, count? }] */
export function Segmented({ options, value, onChange, layoutId = "segmented", ariaLabel }) {
    return (
        <div
            role="radiogroup"
            aria-label={ariaLabel}
            style={{ position: "relative", display: "inline-flex", gap: 2, padding: 4, borderRadius: 14, background: "var(--surface-3)", border: "1px solid var(--line)" }}
        >
            {options.map(({ value: v, label, icon: Icon, count, alert }) => {
                const on = v === value;
                return (
                    <button
                        key={String(v)}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onChange(v)}
                        style={{
                            position: "relative",
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            height: 32,
                            padding: "0 12px",
                            borderRadius: 10,
                            fontSize: 13,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                            color: on ? "var(--brand)" : "var(--text-2)",
                            transition: "color .2s",
                            cursor: "pointer",
                        }}
                    >
                        {on && (
                            <motion.span
                                layoutId={layoutId}
                                style={{ position: "absolute", inset: 0, borderRadius: 10, background: "var(--surface)", boxShadow: "0 2px 8px -2px rgba(0,0,0,.2), 0 0 0 1px var(--line)" }}
                                transition={{ type: "spring", stiffness: 440, damping: 34 }}
                            />
                        )}
                        <span style={{ position: "relative", display: "flex", alignItems: "center", gap: 6 }}>
                            {Icon && <Icon size={14} />}
                            {label}
                            {count !== undefined && (
                                <span style={{ fontSize: 11, fontWeight: 700, padding: "1px 6px", borderRadius: 999, background: on ? "var(--brand-soft)" : "var(--surface)", color: on ? "var(--brand)" : "var(--text-3)" }}>
                                    {count}
                                </span>
                            )}
                            {alert && <span aria-label="Has errors" style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--bad)", boxShadow: "0 0 0 3px var(--bad-soft)" }} />}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

/** Rounded card that holds a sticky-header table and scrolls on its own. */
export function TableCard({ children, className = "" }) {
    return (
        <div className={`dx-card dx-scroll tw-min-h-0 tw-flex-1 tw-overflow-auto tw-p-0 ${className}`}>
            <table className="tw-w-full tw-border-separate tw-border-spacing-0">{children}</table>
        </div>
    );
}

export function Th({ children, sortable, active, direction, onSort, align = "left" }) {
    const Icon = !sortable ? null : active ? (direction === "asc" || direction === "ascending" ? ArrowUp : ArrowDown) : ChevronsUpDown;
    return (
        <th
            scope="col"
            className="tw-sticky tw-top-0 tw-z-10 tw-whitespace-nowrap tw-px-4 tw-py-3 dx-label"
            style={{ background: "var(--surface-2)", borderBottom: "1px solid var(--line)", textAlign: align }}
            aria-sort={active ? (direction === "desc" || direction === "descending" ? "descending" : "ascending") : undefined}
        >
            {sortable ? (
                <button type="button" onClick={onSort} className="tw-inline-flex tw-items-center tw-gap-1.5 tw-uppercase hover:tw-opacity-80" style={{ color: active ? "var(--brand)" : undefined }}>
                    {children}
                    <Icon size={12} />
                </button>
            ) : (
                children
            )}
        </th>
    );
}

export const Td = ({ children, className = "", style, ...rest }) => (
    <td
        className={`tw-whitespace-nowrap tw-px-4 tw-py-3.5 tw-text-[13.5px] ${className}`}
        style={{ borderBottom: "1px solid var(--line)", color: "var(--text)", ...style }}
        {...rest}
    >
        {children}
    </td>
);

/** Skeleton rows that match a table's column count. */
export function TableSkeleton({ cols = 6, rows = 6 }) {
    return Array.from({ length: rows }, (_, r) => (
        <tr key={r}>
            {Array.from({ length: cols }, (_, c) => (
                <td key={c} className="tw-px-4 tw-py-4" style={{ borderBottom: "1px solid var(--line)" }}>
                    <div className="dx-skel tw-h-3.5" style={{ width: `${55 + ((r * 7 + c * 13) % 40)}%`, animationDelay: `${(r + c) * 0.06}s` }} />
                </td>
            ))}
        </tr>
    ));
}

/** Small circular initials avatar used in the partner / company popovers. */
export function Initials({ first, last, src, size = 36 }) {
    const text = `${(first || "")[0] || ""}${(last || "")[0] || ""}`.toUpperCase() || "—";
    if (src) return <img src={src} alt="" className="tw-rounded-full tw-object-cover" style={{ width: size, height: size }} />;
    return (
        <span
            className="tw-flex tw-shrink-0 tw-items-center tw-justify-center tw-rounded-full tw-font-bold tw-text-white"
            style={{ width: size, height: size, fontSize: size * 0.36, background: "var(--brand-grad)" }}
        >
            {text}
        </span>
    );
}

/** Floating info card used for partner/company popovers (position absolutely inside a relative parent). */
export function Popover({ children }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.16 }}
            className="dx-pop tw-absolute tw-left-0 tw-z-100 tw-mt-2 tw-w-72 tw-whitespace-normal tw-p-4 tw-text-left"
        >
            {children}
        </motion.div>
    );
}
