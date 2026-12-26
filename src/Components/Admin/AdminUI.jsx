/* eslint-disable react-refresh/only-export-components */
// Building blocks shared by the admin screens. Styles: src/Styles/admin.css.
import { cloneElement, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronsUpDown, Loader2, RefreshCw, TriangleAlert, X } from "lucide-react";
import Pagination from "../Shared/Pagination";
import { Avatar, EmptyState } from "../Shared/ListUI";
import { Counted, EASE, Elevation, RisingText } from "./Motion";
import useBodyScrollLock from "../../hooks/useBodyScrollLock";
import "../../Styles/admin.css";
import "../../Styles/adminPremium.css";

export const rise = (index = 0) => ({
  initial: { opacity: 0, y: 38, scale: 0.965 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { duration: 0.75, ease: EASE, delay: 0.06 + Math.min(index, 12) * 0.06 },
});

/* ---------- Page heading ---------- */

export function PageHead({ icon: Icon, title, text, children }) {
  return (
    <motion.header {...rise()} className="ad-head">
      <Elevation />
      {Icon && <motion.span className="ad-head-icon" initial={{ scale: 0, rotate: -50 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 210, damping: 14, delay: 0.18 }}><Icon size={27} /></motion.span>}
      <div className="ad-head-text">
        <h1 aria-label={title}><RisingText key={title} text={title} delay={0.16} /></h1>
        {text && <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.42 }}>{text}</motion.p>}
      </div>
      {children && <div className="ad-head-actions">{children}</div>}
    </motion.header>
  );
}

/** items: [{ label, to }], the last one is the current page. */
export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="ad-crumbs">
      {items.map((item, i) => (
        <span key={item.to || item.label} className="ad-row" style={{ gap: 4 }}>
          {i > 0 && <ChevronRight size={14} />}
          {item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/* ---------- Metrics ---------- */

/** Links with `to`, filters with `onClick` (+ `pressed`), otherwise plain. `text` replaces the counted number. */
export function Metric({ icon: Icon, label, value = 0, text, tone = "brand", index = 0, to, onClick, pressed }) {
  const inner = (
    <>
      <span className="ad-metric-icon"><Icon size={21} /></span>
      <span style={{ minWidth: 0 }}>
        <span className="ad-metric-value">{text ?? <Counted value={value} />}</span>
        <span className="ad-metric-label">{label}</span>
      </span>
    </>
  );
  const className = `ad-metric t-${tone}`;
  return (
    <motion.div {...rise(index)}>
      {to ? <Link to={to} className={className}>{inner}</Link>
        : onClick ? <button type="button" onClick={onClick} aria-pressed={pressed} className={className}>{inner}</button>
          : <div className={className}>{inner}</div>}
    </motion.div>
  );
}

export function MetricsSkeleton({ count = 4 }) {
  return Array.from({ length: count }, (_, i) => <div key={i} className="ad-skel" style={{ height: 84, borderRadius: 20 }} />);
}

/* ---------- Panels and states ---------- */

export function Panel({ title, text, action, index = 0, flush = false, className = "", children }) {
  return (
    <motion.section {...rise(index)} className={`ad-panel${flush ? " ad-panel--flush" : ""} ${className}`}>
      {(title || action) && (
        <div className="ad-panel-head" style={flush ? { padding: "18px 20px 0" } : undefined}>
          <div>
            <h2>{title}</h2>
            {text && <p>{text}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </motion.section>
  );
}

export function ErrorState({ title = "This didn't load", message, onRetry }) {
  return (
    <div className="ad-state" role="alert">
      <span className="ad-tile t-bad"><TriangleAlert size={22} /></span>
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry && <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={onRetry}><RefreshCw size={14} /> Try again</button>}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="ad-page" aria-busy="true" aria-label="Loading">
      <div className="ad-skel" style={{ height: 96, borderRadius: 24 }} />
      <div className="ad-two">
        <div className="ad-skel" style={{ height: 380, borderRadius: 22 }} />
        <div className="ad-skel" style={{ height: 380, borderRadius: 22 }} />
      </div>
    </div>
  );
}

/* ---------- Table ---------- */

/**
 * columns: [{ key, label, render(row), sortable?, align?: "right", lead? }]. On phones every row becomes
 * a card: `lead` cells lead it without a label, the others show their label beside the value.
 * `list` (from usePagedList) adds paging.
 */
export function DataTable({ label, columns, rows, rowKey, loading, error, onRetry, sort, onSort, rowTone, empty, list }) {
  const first = loading && rows.length === 0;
  if (error && rows.length === 0) return <ErrorState message={error} onRetry={onRetry} />;
  if (!loading && rows.length === 0) return empty;

  return (
    <>
      {error && <p role="alert" className="ad-field-error" style={{ padding: "10px 16px", margin: 0 }}>{error}</p>}
      <div className={`ad-table-wrap dx-scroll${loading && !first ? " ad-table-busy" : ""}`} aria-busy={loading}>
        <table className="ad-table" aria-label={label}>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const Icon = active ? (sort.direction === "asc" ? ArrowUp : ArrowDown) : ChevronsUpDown;
                return (
                  <th key={c.key} scope="col" className={c.align === "right" ? "is-right" : undefined} aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}>
                    {c.sortable ? <button type="button" className="ad-sort" onClick={() => onSort(c.key)}>{c.label}<Icon size={13} /></button> : c.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {first
              ? Array.from({ length: 6 }, (_, r) => (
                <tr key={r}>{columns.map((c, i) => <td key={c.key} data-label=""><div className="ad-skel" style={{ height: 14, width: `${52 + ((r * 7 + i * 13) % 40)}%`, minWidth: 48 }} /></td>)}</tr>
              ))
              : rows.map((row, i) => (
                <motion.tr
                  key={rowKey(row)} data-tone={rowTone?.(row)}
                  initial={{ opacity: 0, x: -26 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.55, ease: EASE, delay: 0.12 + Math.min(i, 14) * 0.035 }}
                >
                  {columns.map((c) => (
                    <td key={c.key} data-label={c.label} className={[c.lead && "is-lead", c.align === "right" && "is-right"].filter(Boolean).join(" ") || undefined}>
                      {c.render(row)}
                    </td>
                  ))}
                </motion.tr>
              ))}
          </tbody>
        </table>
      </div>
      {list?.paging && (
        <Pagination
          currentPage={list.page} totalPages={list.paging.pages} onPageChange={list.setPage}
          itemsPerPage={list.limit} onItemsPerPageChange={list.setLimit}
          totalItems={list.paging.total} showing={list.paging.showing}
        />
      )}
    </>
  );
}

/** Empty list: says whether a search hid everything or there is nothing yet. */
export function Nothing({ icon, searching, title, text, onClear, children }) {
  return searching
    ? <EmptyState icon={icon} title="No matches" text="Try a different search or clear the filters."><button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={onClear}>Clear filters</button></EmptyState>
    : <EmptyState icon={icon} title={title} text={text}>{children}</EmptyState>;
}

/* ---------- Dialogs ---------- */

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function DialogLayer({ open, onClose, locked, children }) {
  const ref = useRef(null);
  const actions = useRef({});
  actions.current = { onClose, locked };
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const box = ref.current;
    (box?.querySelector("[data-autofocus]") || box)?.focus({ preventScroll: true });
    const onKey = (e) => {
      // A dialog opened on top of this one handles its own keys.
      if (document.querySelectorAll('[role="dialog"], [role="alertdialog"]').length > 1 && !box?.contains(document.activeElement)) return;
      if (e.key === "Escape" && !actions.current.locked) actions.current.onClose();
      if (e.key !== "Tab" || !box) return;
      const items = [...box.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent);
      const edge = e.shiftKey ? items[0] : items.at(-1);
      if (items.length && (document.activeElement === edge || document.activeElement === box)) {
        e.preventDefault();
        (e.shiftKey ? items.at(-1) : items[0]).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="ad-layer" key="layer">
          <motion.div className="ad-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
          {children(ref)}
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

function DialogHead({ id, icon: Icon, title, text, onClose, locked }) {
  return (
    <div className="ad-dialog-head">
      {Icon && <span className="ad-tile"><Icon size={21} /></span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 id={id}>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      <button type="button" className="ad-icon-btn" onClick={onClose} disabled={locked} aria-label="Close"><X size={19} /></button>
    </div>
  );
}

/** Centred dialog (bottom sheet on phones). With `onSubmit` the content is a form. */
export function Modal({ open, onClose, icon, title, text, width = 620, busy = false, onSubmit, footer, children }) {
  const id = useId();
  const Box = onSubmit ? motion.form : motion.div;
  return (
    <DialogLayer open={open} onClose={onClose} locked={busy}>
      {(ref) => (
        <div className="ad-modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
          <Box
            ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className="ad-modal" style={{ maxWidth: width }}
            {...(onSubmit && { noValidate: true, onSubmit: (e) => { e.preventDefault(); if (!busy) onSubmit(); } })}
            initial={{ opacity: 0, y: 90, scale: 0.88, rotateX: -16, transformPerspective: 1200 }} animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }} exit={{ opacity: 0, y: 44, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 280, damping: 27 }}
          >
            <DialogHead id={id} icon={icon} title={title} text={text} onClose={onClose} locked={busy} />
            <div className="ad-dialog-body dx-scroll">{children}</div>
            {footer && <div className="ad-dialog-foot">{footer}</div>}
          </Box>
        </div>
      )}
    </DialogLayer>
  );
}

export function Drawer({ open, onClose, icon, title, text, children }) {
  const id = useId();
  return (
    <DialogLayer open={open} onClose={onClose}>
      {(ref) => (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 900 }} onMouseDown={onClose} />
          <motion.aside
            ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className="ad-drawer"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 260, damping: 32 }}
          >
            <DialogHead id={id} icon={icon} title={title} text={text} onClose={onClose} />
            <div className="ad-dialog-body dx-scroll">{children}</div>
          </motion.aside>
        </>
      )}
    </DialogLayer>
  );
}

export function SubmitButton({ busy, disabled, children, ...rest }) {
  return (
    <button type="submit" className="dx-btn dx-btn-primary" disabled={busy || disabled} {...rest}>
      {busy && <Loader2 size={16} className="dx-spin" />}{children}
    </button>
  );
}

/* ---------- Form fields ---------- */

/** Wraps one control and connects its label, hint and error to it. */
export function Field({ label, required, error, hint, wide, children }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={`ad-field${wide ? " wide" : ""}`}>
      <label className="ad-field-label" htmlFor={id}>{label}{required && <i aria-hidden="true"> *</i>}</label>
      {cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? `${id}-note` : undefined,
        "aria-required": required || undefined,
      })}
      {note && <span id={`${id}-note`} className={error ? "ad-field-error" : "ad-field-hint"} role={error ? "alert" : undefined}>{note}</span>}
    </div>
  );
}

export function Select({ small, className = "", children, style, ...rest }) {
  return (
    <div className={`ad-select${small ? " ad-select--sm" : ""} ${className}`} style={style}>
      <select className="dx-input" {...rest}>{children}</select>
      <ChevronDown size={15} />
    </div>
  );
}

/** Country code + number, stored as { phone_number_extension, phone_number }. */
export function PhoneInput({ value, onChange, codes, ...rest }) {
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <Select aria-label="Country code" value={value.phone_number_extension} style={{ width: 112, flexShrink: 0 }} onChange={(e) => onChange({ ...value, phone_number_extension: e.target.value })}>
        {codes.map((c) => <option key={c.code} value={c.code}>{c.flag} +{c.code}</option>)}
      </Select>
      <input
        className="dx-input" type="tel" inputMode="numeric" placeholder="10-digit number" value={value.phone_number}
        onChange={(e) => onChange({ ...value, phone_number: e.target.value.replace(/\D/g, "").slice(0, 10) })} {...rest}
      />
    </div>
  );
}

/** Type a tag and press Enter or comma. */
export function TagInput({ value, onChange, ...rest }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const tag = draft.trim();
    if (tag && !value.some((t) => t.toLowerCase() === tag.toLowerCase())) onChange([...value, tag]);
    setDraft("");
  };
  return (
    <div>
      <input
        className="dx-input" value={draft} placeholder="Type and press Enter" onBlur={add}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
          if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        {...rest}
      />
      {value.length > 0 && (
        <div className="ad-tags" style={{ marginTop: 8 }}>
          {value.map((tag) => (
            <span key={tag} className="dx-chip">{tag}
              <button type="button" className="ad-tag-x" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}><X size={13} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- People ---------- */

export const fullName = (person) => `${person?.first_name || ""} ${person?.last_name || ""}`.trim() || person?.name || person?.email || "Unknown";
export const phoneText = (list) => {
  const p = [].concat(list || [])[0];
  return p?.phone_number ? `+${p.phone_number_extension || "91"} ${p.phone_number}` : "—";
};

export function Person({ name, sub, src, size = 36 }) {
  return (
    <span className="ad-row">
      <Avatar name={name} src={src} size={size} rounded="tw-rounded-full" />
      <span style={{ minWidth: 0 }}>
        <span className="ad-strong ad-clip">{name}</span>
        {sub && <span className="ad-muted ad-clip" style={{ fontSize: 12.5 }}>{sub}</span>}
      </span>
    </span>
  );
}

export function AvatarStack({ names, max = 3, size = 30 }) {
  if (!names.length) return <span className="ad-muted" style={{ fontSize: 13 }}>Unassigned</span>;
  return (
    <span className="ad-avatars" role="img" aria-label={names.join(", ")} title={names.join(", ")}>
      {names.slice(0, max).map((name, i) => <Avatar key={`${name}-${i}`} name={name} size={size} rounded="tw-rounded-full" />)}
      {names.length > max && <span className="ad-avatar-more" style={{ width: size, height: size }}>+{names.length - max}</span>}
    </span>
  );
}

/* ---------- Timeline ---------- */

export const showValue = (value) => {
  if (value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)) return "empty";
  if (Array.isArray(value)) return value.map(showValue).join(", ");
  if (typeof value === "object") return Object.values(value).filter((v) => v !== null && typeof v !== "object").join(", ") || "updated";
  return String(value).replaceAll("_", " ");
};

/** events: [{ id, icon, tone, title, time, changes: [{ label, before, after }] }] */
export function Timeline({ events }) {
  return (
    <ul className="ad-timeline">
      <AnimatePresence initial>
        {events.map(({ id, icon: Icon, tone = "brand", title, time, changes = [] }, i) => (
          <motion.li key={id} layout="position" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.38, ease: EASE, delay: Math.min(i, 10) * 0.04 }}>
            <span className={`ad-dot t-${tone}`}><Icon size={16} /></span>
            <div className="ad-event-title">{title}</div>
            <div className="ad-event-time">{time}</div>
            {changes.length > 0 && (
              <div className="ad-changes">
                {changes.map((c) => (
                  <div key={c.label} className="ad-change"><b>{c.label}</b><del>{showValue(c.before)}</del><ChevronRight size={13} aria-label="to" /><ins>{showValue(c.after)}</ins></div>
                ))}
              </div>
            )}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

export function Meter({ value = 0, tone = "brand", label }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={`ad-meter t-${tone}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <motion.span initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1.3, ease: EASE, delay: 0.2 }} />
    </div>
  );
}
