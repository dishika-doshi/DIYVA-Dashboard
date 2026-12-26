import { useState } from "react";
import { Archive, ArchiveRestore, History, Pencil, PlusCircle, Trash2 } from "lucide-react";
import { ErrorState, Nothing, Panel, Timeline } from "./AdminUI";
import { SearchField } from "../Shared/ListUI";
import { useAsync } from "../../hooks/useAdminData";
import { dateTime, plural, sentence } from "../../Utils/adminFormat";

const ACTION = {
  create: { icon: PlusCircle, tone: "ok", verb: "created" }, update: { icon: Pencil, tone: "brand", verb: "updated" }, delete: { icon: Trash2, tone: "bad", verb: "deleted" },
  archive: { icon: Archive, tone: "warn", verb: "archived" }, restore: { icon: ArchiveRestore, tone: "ok", verb: "restored" },
};
const LABEL = { dept_name: "Name", dept_description: "Description", stage_name: "Name", stage_description: "Description" };

/** Searchable history of department or stage changes. */
export default function AuditTrail({ load, deps = [], nameOf, noun }) {
  const { data, loading, error, reload } = useAsync(load, deps);
  const [search, setSearch] = useState("");
  const all = data || [];
  const q = search.trim().toLowerCase();
  const shown = all.filter((a) => !q || `${nameOf(a)} ${a.action} ${ACTION[a.action]?.verb} ${a.changed_by_name}`.toLowerCase().includes(q));
  const events = shown.map((a, i) => {
    const { verb, ...look } = ACTION[a.action] || ACTION.update;
    const { before = {}, after = {} } = a.changes || {};
    return {
      id: a.audit_id || a._id || `${a.timestamp}-${i}`, ...look, time: dateTime(a.timestamp),
      title: <><b>{a.changed_by_name || "Someone"}</b> {verb} {noun} <b>{nameOf(a)}</b></>,
      changes: a.action === "create" ? [] : Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])).map((k) => ({ label: LABEL[k] || sentence(k), before: before[k], after: after[k] })),
    };
  });
  return (
    <Panel index={1} title="Audit trail" text={data ? plural(shown.length, "record") : "Loading records"} action={<SearchField className="tw-w-full sm:tw-w-72" value={search} onChange={setSearch} placeholder="Search the audit trail" />}>
      {loading && !data && [1, 2, 3, 4].map((i) => <div key={i} className="ad-skel" style={{ height: 56, marginBottom: 12 }} />)}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (events.length ? <Timeline events={events} /> : <Nothing icon={History} searching={Boolean(q)} onClear={() => setSearch("")} title="No changes recorded" text="Edits show up here with who made them and when." />)}
    </Panel>
  );
}
