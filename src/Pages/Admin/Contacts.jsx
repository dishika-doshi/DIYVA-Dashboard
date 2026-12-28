import { useState } from "react";
import { BadgeCheck, Contact, Handshake, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "react-toastify";
import { DataTable, Nothing, PageHead, Panel, Person, phoneText } from "../../Components/Admin/AdminUI";
import { ContactFormModal } from "../../Components/Admin/ContactForm";
import ConfirmDialog from "../../Components/Shared/ConfirmDialog";
import { PageTabs, SearchField, StatusBadge } from "../../Components/Shared/ListUI";
import { useCan, usePagedList, useSort } from "../../hooks/useAdminData";
import { deleteContact, listContacts, listPartnerContacts, verifyContact } from "../../Services/contactsApi";
import { sentence, shortDate } from "../../Utils/adminFormat";

const nameOf = (c) => c.names || `${c.first_name || ""} ${c.last_name || ""}`.trim() || "Unnamed";
const isVerified = (c) => c.account_status === "verified";
const SORTS = {
  name: nameOf, email: (c) => c.email, company: (c) => c.customer_company_name || c.company_name, status: (c) => c.account_status,
  created: (c) => new Date(c.created_at).getTime(), updated: (c) => new Date(c.updated_at || 0).getTime(),
};
const TABS = [{ id: "customer", label: "Customers", icon: UserRound }, { id: "partner", label: "Partners", icon: Handshake }];

export default function Contacts() {
  const can = useCan();
  const [tab, setTab] = useState("customer");
  const [form, setForm] = useState({ open: false, contact: null });
  const [confirm, setConfirm] = useState(null); // { action: "delete" | "verify", contact }
  const [busy, setBusy] = useState(false);
  const customers = tab === "customer";
  const list = usePagedList(customers ? listContacts : listPartnerContacts, [tab]);
  const { sorted, sort, toggle } = useSort(list.rows, SORTS, { key: "created", direction: "desc" });

  const run = async () => {
    const { action, contact } = confirm;
    setBusy(true);
    try {
      await (action === "delete" ? deleteContact : verifyContact)(contact.contact_id);
      toast.success(action === "delete" ? "Contact deleted." : "Contact verified.");
      setConfirm(null);
      list.reload();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: "name", label: "Name", sortable: true, lead: true, render: (c) => <Person name={nameOf(c)} sub={customers ? c.position : sentence(c.role)} src={c.profile_url} /> },
    { key: "email", label: "Email", sortable: true, render: (c) => <span className="ad-clip" title={c.email}>{c.email}</span> },
    { key: "phone", label: "Phone", render: (c) => <span style={{ whiteSpace: "nowrap" }}>{phoneText(c.phone_number || c.phone_numbers)}</span> },
    { key: "company", label: "Company", sortable: true, render: (c) => <span className="ad-clip">{c.customer_company_name || c.company_name || "—"}</span> },
    { key: "created", label: "Created", sortable: true, render: (c) => <span style={{ whiteSpace: "nowrap" }}>{shortDate(c.created_at)}</span> },
    ...(customers ? [{ key: "updated", label: "Updated", sortable: true, render: (c) => <span style={{ whiteSpace: "nowrap" }}>{shortDate(c.updated_at)}</span> }] : []),
    { key: "status", label: "Status", sortable: true, render: (c) => <StatusBadge status={c.account_status} /> },
    ...(customers ? [{
      key: "actions", label: "Actions", align: "right", render: (c) => (
        <span className="ad-row" style={{ gap: 2 }}>
          {can("updateContact") && !isVerified(c) && <button type="button" className="ad-icon-btn ok" title="Verify" aria-label={`Verify ${nameOf(c)}`} onClick={() => setConfirm({ action: "verify", contact: c })}><BadgeCheck size={17} /></button>}
          {can("updateContact") && <button type="button" className="ad-icon-btn" title="Edit" aria-label={`Edit ${nameOf(c)}`} onClick={() => setForm({ open: true, contact: c })}><Pencil size={16} /></button>}
          {can("deleteContact") && <button type="button" className="ad-icon-btn danger" title="Delete" aria-label={`Delete ${nameOf(c)}`} onClick={() => setConfirm({ action: "delete", contact: c })}><Trash2 size={16} /></button>}
        </span>
      ),
    }] : []),
  ];

  const name = confirm ? nameOf(confirm.contact) : "";
  return (
    <div className="ad-page fit-page">
      <PageHead icon={Contact} title="Contacts" text="Customers and the people at your partner companies.">
        {customers && can("createContact") && <button type="button" className="ad-brass" onClick={() => setForm({ open: true, contact: null })}><Plus size={17} /> Add contact</button>}
      </PageHead>
      <div className="ad-toolbar">
        <PageTabs tabs={TABS} active={tab} onChange={setTab} layoutId="contact-tabs" />
        <SearchField className="grow" value={list.search} onChange={list.setSearch} placeholder="Search by name, email or company" />
      </div>
      <Panel flush index={1}>
        <DataTable
          key={tab} label={customers ? "Customer contacts" : "Partner contacts"} columns={columns} rows={sorted} rowKey={(c) => c.contact_id || c._id} loading={list.loading} error={list.error} onRetry={list.reload}
          sort={sort} onSort={toggle} list={list}
          empty={<Nothing icon={Contact} searching={Boolean(list.term)} onClear={() => list.setSearch("")} title={customers ? "No contacts yet" : "No partner contacts yet"} text={customers ? "Add a contact to start a deal with them." : "People appear here when a partner company registers."} />}
        />
      </Panel>
      <ContactFormModal open={form.open} contact={form.contact} onClose={() => setForm((f) => ({ ...f, open: false }))} onSaved={list.reload} />
      <ConfirmDialog
        open={Boolean(confirm)} loading={busy} onConfirm={run} onCancel={() => setConfirm(null)}
        tone={confirm?.action === "verify" ? "ok" : "bad"} icon={confirm?.action === "verify" ? BadgeCheck : undefined}
        title={confirm?.action === "verify" ? `Verify ${name}?` : `Delete ${name}?`} confirmLabel={confirm?.action === "verify" ? "Verify contact" : "Delete contact"}
      >
        {confirm?.action === "verify" ? "This marks their email and phone number as checked." : "The contact is removed for everyone. This can't be undone."}
      </ConfirmDialog>
    </div>
  );
}
