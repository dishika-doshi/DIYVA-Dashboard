import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeftRight, BadgeIndianRupee, FolderKanban, History, Mail, MapPin, PartyPopper, Pencil, Phone, PlusCircle } from "lucide-react";
import { toast } from "react-toastify";
import { Breadcrumbs, ErrorState, Field, Modal, PageHead, PageSkeleton, Panel, Person, SubmitButton, Timeline, fullName, phoneText } from "../../Components/Admin/AdminUI";
import ConfirmDialog from "../../Components/Shared/ConfirmDialog";
import { EmptyState } from "../../Components/Shared/ListUI";
import { Burst } from "../../Components/Shared/PremiumUI";
import { useAsync, useCan } from "../../hooks/useAdminData";
import { dealLocation, dealOutcome, getDeal, getDealAudits, pipelineOf, stageLabel, stageOf, updateDeal, updateDealStage } from "../../Services/dealsApi";
import { formatCurrency_lac_crore as money } from "../../Utils/Functions/utils";
import { dateTime, inputDate, sentence, shortDate } from "../../Utils/adminFormat";

const EVENT = {
  deal_created: { icon: PlusCircle, tone: "ok", text: "added this deal" },
  stage_changed: { icon: ArrowLeftRight, tone: "accent", text: "moved this deal" },
  deal_updated: { icon: Pencil, tone: "brand", text: "updated this deal" },
};
const FIELD_LABEL = { deal_stage_id: "Stage", deal_value: "Amount", close_date: "Closing date" };

export default function DealDetails() {
  const { dealId } = useParams();
  const can = useCan();
  const { data: deal, loading, error, reload, setData } = useAsync(() => getDeal(dealId), [dealId]);
  const audits = useAsync(() => getDealAudits(dealId), [dealId]);
  const [target, setTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  if (!deal) return loading ? <PageSkeleton /> : <div className="ad-page"><Panel><ErrorState title="This deal didn't load" message={error} onRetry={reload} /></Panel></div>;

  const { stages } = pipelineOf(deal);
  const current = stages.findIndex((s) => s.id === deal.deal_stage_id);
  const outcome = dealOutcome(deal);
  const canEdit = can("updateDeal");
  const owner = deal.created_user;

  const moveStage = async () => {
    setSaving(true);
    try {
      await updateDealStage(dealId, target.id);
      const next = { ...deal, deal_stage_id: target.id, probability: Number(target.metadata?.probability ?? deal.probability) };
      setData(next);
      toast.success(`Moved to ${target.label}.`);
      if (dealOutcome(next) === "won") { setCelebrate(true); setTimeout(() => setCelebrate(false), 1600); }
      setTarget(null);
      audits.reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const show = (field, value) => {
    if (field === "deal_stage_id") return stageLabel({ ...deal, deal_stage_id: value });
    if (field === "deal_value") return money(value);
    return field === "close_date" ? shortDate(value) : value;
  };
  const events = (audits.data || []).map((a) => {
    // Field "init" is the backend's snapshot of the new record, not a change.
    const created = a.change_type === "deal_created" || a.changes?.some((c) => c.field === "init");
    const kind = created ? EVENT.deal_created : EVENT[a.change_type] || EVENT.deal_updated;
    return {
      id: a.id, ...kind, title: <><b>{a.user_name || "Someone"}</b> {kind.text}</>, time: dateTime(a.timestamp),
      changes: created ? [] : (a.changes || []).map((c) => ({ label: FIELD_LABEL[c.field] || sentence(c.field), before: show(c.field, c.previous), after: show(c.field, c.new) })),
    };
  });

  return (
    <div className="ad-page fit-page">
      <Breadcrumbs items={[{ label: "Deals", to: "/admin/deals" }, { label: deal.deal_name }]} />
      <PageHead icon={BadgeIndianRupee} title={deal.deal_name} text={`${deal.deal_company_name || "No company"} · added ${shortDate(deal.created_at)}`}>
        {deal.project_id && <Link to={`/admin/projects/${deal.project_id}`} className="ad-glass"><FolderKanban size={16} /> Open project</Link>}
        {canEdit && <button type="button" className="ad-brass" onClick={() => setEditing(true)}><Pencil size={16} /> Edit deal</button>}
      </PageHead>

      <div className="fit-scroll">
      <Panel index={1} title={stageLabel(deal)} text={canEdit ? "Choose a stage to move this deal." : "Current stage"} action={outcome === "won" ? <span className="dx-chip dx-chip-ok" style={{ position: "relative" }}><PartyPopper size={13} /> Won<Burst active={celebrate} /></span> : outcome === "lost" ? <span className="dx-chip dx-chip-bad">Lost</span> : null}>
        <div className="ad-pipe" role="group" aria-label="Deal stages">
          {stages.map((s, i) => (
            <button
              key={s.id} type="button" disabled={!canEdit} aria-current={i === current ? "step" : undefined}
              className={`${i === current ? `is-now ${outcome}` : i < current && outcome !== "lost" ? "is-done" : ""}`}
              onClick={() => i !== current && setTarget(s)}
            >{s.label}</button>
          ))}
        </div>
      </Panel>

      <div className="ad-two">
        <Panel index={2} title="Activity">
          {audits.error && <ErrorState message={audits.error} onRetry={audits.reload} />}
          {!audits.data && audits.loading && <div className="ad-skel" style={{ height: 160 }} />}
          {events.length > 0 ? <Timeline events={events} /> : audits.data && <EmptyState icon={History} title="No activity yet" text="Stage moves and edits appear here." />}
        </Panel>
        <div className="ad-stack">
          <Panel index={3} title="Deal details">
            <dl className="ad-facts">
              <div><dt>Amount</dt><dd className="ad-metric-value">{deal.deal_value ? money(deal.deal_value) : "Not set"}</dd></div>
              <div><dt>Chance of winning</dt><dd>{Math.round((Number(deal.probability ?? stageOf(deal)?.metadata?.probability) || 0) * 100)}%</dd></div>
              <div><dt>Expected closing date</dt><dd>{deal.close_date ? shortDate(deal.close_date) : "Not set"}</dd></div>
              <div><dt>Location</dt><dd className="ad-row" style={{ alignItems: "flex-start" }}><MapPin size={16} style={{ flexShrink: 0, marginTop: 3 }} />{dealLocation(deal) || "Not set"}</dd></div>
              <div><dt>Notes</dt><dd style={{ whiteSpace: "pre-wrap" }}>{deal.notes || "No notes"}</dd></div>
            </dl>
          </Panel>
          {owner && (
            <Panel index={4} title={owner.account_type === "partner" ? "Partner" : "Client"}>
              <Person name={fullName(owner)} sub={owner.company_name || deal.deal_company_name} src={owner.profile_url} size={44} />
              <dl className="ad-facts" style={{ marginTop: 16 }}>
                <div><dt>Email</dt><dd className="ad-row"><Mail size={15} />{owner.email ? <a className="ad-link" href={`mailto:${owner.email}`}>{owner.email}</a> : "—"}</dd></div>
                <div><dt>Phone</dt><dd className="ad-row"><Phone size={15} />{phoneText(owner.phone_numbers)}</dd></div>
              </dl>
            </Panel>
          )}
        </div>
      </div>
      </div>

      <ConfirmDialog open={Boolean(target)} tone="alert" icon={ArrowLeftRight} title={`Move to ${target?.label}?`} confirmLabel="Move deal" loading={saving} onConfirm={moveStage} onCancel={() => setTarget(null)}>
        {deal.deal_name} is now at {stageLabel(deal)}.
      </ConfirmDialog>
      <EditDeal open={editing} deal={deal} onClose={() => setEditing(false)} onSaved={(changes) => { setData({ ...deal, ...changes }); audits.reload(); }} />
    </div>
  );
}

function EditDeal({ open, deal, onClose, onSaved }) {
  const [form, setForm] = useState({ amount: "", date: "", notes: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setForm({ amount: deal.deal_value || "", date: inputDate(deal.close_date), notes: deal.notes || "" }); setError(""); }
  }, [open, deal]);

  const submit = async () => {
    if (form.amount !== "" && !(Number(form.amount) >= 0)) { setError("Enter an amount of zero or more."); return; }
    const changes = {};
    if (Number(form.amount || 0) !== Number(deal.deal_value || 0)) changes.deal_value = Number(form.amount || 0);
    if (form.date !== inputDate(deal.close_date)) changes.close_date = form.date || null;
    if (form.notes.trim() !== (deal.notes || "")) changes.notes = form.notes.trim();
    if (!Object.keys(changes).length) { onClose(); return; }
    setBusy(true);
    try {
      await updateDeal(deal.deal_id || deal._id, changes);
      toast.success("Deal updated.");
      onClose();
      onSaved(changes);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} busy={busy} onSubmit={submit} icon={Pencil} title="Edit deal" text={deal.deal_name} width={520}
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><SubmitButton busy={busy}>Save changes</SubmitButton></>}>
      <div className="ad-form">
        <Field label="Amount (₹)" error={error}><input data-autofocus className="dx-input" type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        <Field label="Expected closing date"><input className="dx-input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        <Field wide label="Notes"><textarea className="dx-input" rows={5} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
