/* eslint-disable react-refresh/only-export-components */
// Pieces shared by the project, department and step screens.
import { useState } from "react";
import { useRecoilValue } from "recoil";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CircleDashed, Clock, Loader2, OctagonAlert, UserPlus, Users } from "lucide-react";
import { toast } from "react-toastify";
import { Modal, Person, fullName } from "../../Components/Admin/AdminUI";
import { EmptyState, SearchField } from "../../Components/Shared/ListUI";
import { addStepMember, removeStepMember } from "../../Services/stepsApi";
import { userIdState, userRoleState } from "../../State/User";

export const STEP_STATUS = {
  not_started: { label: "Not started", chip: "dx-chip-muted", tone: "muted", icon: CircleDashed },
  in_progress: { label: "In progress", chip: "", tone: "brand", icon: Clock },
  completed: { label: "Completed", chip: "dx-chip-ok", tone: "ok", icon: Check },
  delayed: { label: "Delayed", chip: "dx-chip-bad", tone: "bad", icon: OctagonAlert },
};
/** The backend also uses "pending" for a step nobody has started. */
export const stepStatus = (step) => (step.is_completed ? "completed" : STEP_STATUS[step.status] ? step.status : "not_started");

export function StepChip({ status }) {
  const { label, chip, icon: Icon } = STEP_STATUS[status];
  return <span className={`dx-chip ${chip}`}><Icon size={12} /> {label}</span>;
}

const RANK = { admin: 3, employee: 2, guest: 1 };
/** What the signed-in user may do in a department: "admin", "employee", "guest" or null when they aren't in it. */
export function useDepartmentAccess() {
  const userId = useRecoilValue(userIdState);
  const role = useRecoilValue(userRoleState);
  return (department) => {
    if (["admin", "superadmin"].includes(role)) return "admin";
    const member = department?.members?.find((m) => m.user_id === userId);
    if (!member) return null;
    const level = member.department_access?.find((a) => a.department_id === department.department_id)?.access_level;
    return RANK[level] ? level : "guest";
  };
}

export const ACCESS_LABEL = { admin: "Full access", employee: "Can work on steps", guest: "Can view" };

export function MembersModal({ open, onClose, step, people, projectId, onChange }) {
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const assigned = new Set((step?.members || []).map((m) => m.user_id));
  const q = search.trim().toLowerCase();
  const shown = people.filter((p) => !q || `${fullName(p)} ${p.email}`.toLowerCase().includes(q));

  const toggle = async (person) => {
    const has = assigned.has(person.user_id);
    setBusyId(person.user_id);
    try {
      await (has ? removeStepMember : addStepMember)({ projectId, departmentId: step.department_id, stageId: step.stage_id, userId: person.user_id });
      onChange(has ? step.members.filter((m) => m.user_id !== person.user_id) : [...step.members, person]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} icon={Users} width={480} title="Step members" text={step?.stage_name}
      footer={<button type="button" className="dx-btn dx-btn-primary" onClick={onClose}>Done</button>}>
      <SearchField value={search} onChange={setSearch} placeholder="Search people" />
      <ul className="ad-list" style={{ marginTop: 14 }}>
        <AnimatePresence initial={false}>
          {shown.map((p) => {
            const on = assigned.has(p.user_id);
            return (
              <motion.li key={p.user_id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="ad-item" style={{ padding: "9px 12px" }}>
                <div className="ad-item-body"><Person name={fullName(p)} sub={p.email} /></div>
                <button type="button" className={`dx-btn dx-btn-sm ${on ? "dx-btn-ghost" : "dx-btn-primary"}`} disabled={busyId !== null} aria-label={`${on ? "Remove" : "Add"} ${fullName(p)}`} onClick={() => toggle(p)}>
                  {busyId === p.user_id ? <Loader2 size={14} className="dx-spin" /> : on ? <Check size={14} /> : <UserPlus size={14} />}{on ? "Added" : "Add"}
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {!shown.length && <EmptyState icon={Users} title="No one found" text="Only people with access to this project can be added." />}
    </Modal>
  );
}
