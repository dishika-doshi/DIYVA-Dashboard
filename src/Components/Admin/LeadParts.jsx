/* eslint-disable react-refresh/only-export-components */
// Shared by the three lead pages (contact form, blog query, WhatsApp).
import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CheckCircle2, ChevronDown, CircleDot, ClipboardList, Mail, MessageCircle, Newspaper, Phone, RefreshCw, Sparkles, XCircle } from "lucide-react";
import { toast } from "react-toastify";
import { Drawer, Select } from "./AdminUI";
import { SearchField } from "../Shared/ListUI";
import { useCan } from "../../hooks/useAdminData";
import { updateLeadStatus } from "../../Services/leadsApi";
import { dateTime } from "../../Utils/adminFormat";
import "../../Styles/leads.css";

export const LEAD_SOURCES = [
  { id: "contact_form", slug: "contact-form", label: "Contact form", text: "Enquiries sent from the website contact form.", icon: ClipboardList },
  { id: "blog_query", slug: "blog-query", label: "Blog query", text: "Questions readers asked under blog articles.", icon: Newspaper },
  { id: "whatsapp", slug: "whatsapp", label: "WhatsApp", text: "Conversations started on WhatsApp.", icon: MessageCircle },
];

export const LEAD_STATUS = {
  new: { label: "New", chip: "dx-chip-warn", tone: "warn", icon: Sparkles },
  contacted: { label: "Contacted", chip: "", tone: "brand", icon: CircleDot },
  qualified: { label: "Qualified", chip: "dx-chip-ok", tone: "ok", icon: CheckCircle2 },
  closed: { label: "Closed", chip: "dx-chip-muted", tone: "muted", icon: XCircle },
};

export function LeadStatusChip({ status }) {
  const { label, chip, icon: Icon } = LEAD_STATUS[status] || LEAD_STATUS.new;
  return <span className={`dx-chip ${chip}`}><Icon size={12} /> {label}</span>;
}

const digits = (phone) => String(phone || "").replace(/\D/g, "");
export const whatsappLink = (phone) => (digits(phone) ? `https://wa.me/${digits(phone)}` : "");
/** Addresses come from outside, so only ordinary web links become clickable. */
export const webLink = (url) => (/^https?:\/\//i.test(url || "") ? url : "");

/** The dropdown that switches between the three lead pages. */
export function SourceMenu({ source, summary }) {
  const id = useId();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const current = LEAD_SOURCES.find((s) => s.id === source);
  const fresh = (s) => summary?.[s.id]?.new || 0;

  useEffect(() => {
    if (!open) return undefined;
    box.current.querySelector('[aria-checked="true"]')?.focus();
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const close = () => { setOpen(false); box.current.querySelector(".ld-source-btn").focus(); };
  const onKeyDown = (e) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    const items = [...box.current.querySelectorAll('[role="menuitemradio"]')];
    const at = items.indexOf(document.activeElement);
    const to = { ArrowDown: (at + 1) % items.length, ArrowUp: (at - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); items[to].focus(); }
  };

  const Icon = current.icon;
  return (
    <div ref={box} className="ld-source" onKeyDown={onKeyDown}>
      <button type="button" className="ld-source-btn" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={`Lead source: ${current.label}`} onClick={() => setOpen((o) => !o)}>
        <span className="ld-source-icon"><Icon size={20} /></span>
        <span className="ld-source-text"><small>Lead source</small><b>{current.label}</b></span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 22 }} style={{ display: "grid" }}><ChevronDown size={18} /></motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={id} role="menu" aria-label="Lead source" className="ld-source-menu"
            initial={{ opacity: 0, y: -10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ type: "spring", stiffness: 380, damping: 28 }}
          >
            {LEAD_SOURCES.map((s, i) => (
              <motion.button
                key={s.id} type="button" role="menuitemradio" aria-checked={s.id === source} tabIndex={-1} className="ld-source-item"
                initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 + i * 0.05, duration: 0.3 }}
                onClick={() => { close(); if (s.id !== source) navigate(`/admin/leads/${s.slug}`); }}
              >
                <span className="ld-source-icon"><s.icon size={19} /></span>
                <span className="ld-source-text"><b>{s.label}</b><small>{s.text}</small></span>
                {fresh(s) > 0 && <span className="ld-count">{fresh(s)} new</span>}
                {s.id === source && <Check size={17} className="ld-source-check" />}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Dropdown, search, page-specific filters and refresh. */
export function LeadToolbar({ source, summary, list, placeholder, onRefresh, children }) {
  return (
    <div className="ad-toolbar ld-toolbar">
      <SourceMenu source={source} summary={summary} />
      <SearchField className="grow" value={list.search} onChange={list.setSearch} placeholder={placeholder} />
      {children}
      <button type="button" className="dx-btn dx-btn-ghost push" aria-label="Refresh" onClick={onRefresh} disabled={list.loading}><RefreshCw size={15} className={list.loading ? "dx-spin" : ""} /><span>Refresh</span></button>
    </div>
  );
}

/** One button per status, with counts. An empty value means every status. */
export function StatusPills({ value, onChange, counts = {} }) {
  return (
    <div className="ld-pills" role="group" aria-label="Filter by status">
      {[["", "All", counts.total], ...Object.entries(LEAD_STATUS).map(([id, s]) => [id, s.label, counts[id]])].map(([id, label, count]) => (
        <button key={id || "all"} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{label}{count !== undefined && <span>{count}</span>}</button>
      ))}
    </div>
  );
}

/** Editable for people who may update deals, otherwise a plain chip. */
export function LeadStatusSelect({ lead, onChanged }) {
  const can = useCan();
  const [busy, setBusy] = useState(false);
  if (!can("updateDeal")) return <LeadStatusChip status={lead.status} />;
  const change = async (status) => {
    if (busy) return;
    setBusy(true);
    try {
      const saved = await updateLeadStatus(lead.lead_id, status);
      toast.success(`${lead.name || "Lead"} marked as ${LEAD_STATUS[status].label.toLowerCase()}.`);
      onChanged({ ...lead, ...saved });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Select small className="ld-status" aria-label={`Status of ${lead.name || "this lead"}`} value={lead.status} aria-busy={busy} onChange={(e) => change(e.target.value)}>
      {Object.entries(LEAD_STATUS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
    </Select>
  );
}

export function ReplyLinks({ lead, subject }) {
  const wa = whatsappLink(lead.phone);
  return (
    <div className="ld-actions">
      {lead.email && <a className="dx-btn dx-btn-primary dx-btn-sm" href={`mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(subject)}`}><Mail size={15} /> Reply by email</a>}
      {wa && <a className="dx-btn dx-btn-ghost dx-btn-sm" href={`tel:+${digits(lead.phone)}`}><Phone size={15} /> Call</a>}
      {wa && <a className="dx-btn dx-btn-ghost dx-btn-sm" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> WhatsApp</a>}
    </div>
  );
}

/** Full details of a contact form or blog lead. `facts`: [[label, value]]. */
export function LeadDrawer({ lead, onClose, onChanged, icon, subject, heading, facts }) {
  const [shown, setShown] = useState(lead); // keeps the text in place while the drawer slides out
  useEffect(() => { if (lead) setShown(lead); }, [lead]);
  if (!shown) return null;
  return (
    <Drawer open={Boolean(lead)} onClose={onClose} icon={icon} title={shown.name || "Unknown"} text={dateTime(shown.created_at)}>
      <div className="ad-stack">
        <ReplyLinks lead={shown} subject={subject(shown)} />
        <div className="ld-message">
          <h3>{heading(shown)}</h3>
          <p>{shown.message || "No message."}</p>
        </div>
        <div className="ld-status-row"><span className="ad-field-label" style={{ margin: 0 }}>Status</span><LeadStatusSelect lead={shown} onChanged={onChanged} /></div>
        <dl className="ad-facts">
          {facts(shown).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}
        </dl>
      </div>
    </Drawer>
  );
}
