import { useEffect, useState } from "react";
import { BadgeIndianRupee } from "lucide-react";
import { toast } from "react-toastify";
import { Field, Modal, Select, SubmitButton, fullName } from "./AdminUI";
import { ContactFields, emptyContact, contactErrors, contactPayload } from "./ContactForm";
import { Segmented } from "../Shared/PortfolioUI";
import { addContact, listCompanyContacts } from "../../Services/contactsApi";
import { createDeal } from "../../Services/dealsApi";
import { inputDate } from "../../Utils/adminFormat";

const EMPTY = { name: "", company: "", address: "", pincode: "", city: "", state: "", amount: "", closingDate: "", notes: "" };

/** Creates a deal and its project for a saved contact, or for a new one added on the way. */
export default function DealFormModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [who, setWho] = useState("existing");
  const [contactId, setContactId] = useState("");
  const [contact, setContact] = useState(emptyContact);
  const [contacts, setContacts] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setForm(EMPTY); setWho("existing"); setContactId(""); setContact(emptyContact()); setErrors({});
    listCompanyContacts().then((rows) => alive && setContacts(rows)).catch((e) => alive && toast.error(`Contacts didn't load: ${e.message}`));
    return () => { alive = false; };
  }, [open]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((x) => ({ ...x, [key]: "" }));
  };
  const chooseContact = (e) => {
    const id = e.target.value;
    setContactId(id);
    setErrors((x) => ({ ...x, contact: "" }));
    const chosen = contacts.find((c) => c.contact_id === id);
    if (chosen?.customer_company_name) setForm((f) => ({ ...f, company: f.company || chosen.customer_company_name }));
  };

  const submit = async () => {
    const next = {};
    [["name", "a deal name"], ["company", "the client's company"], ["address", "the site address"], ["city", "the city"], ["state", "the state"]]
      .forEach(([key, what]) => { if (!form[key].trim()) next[key] = `Enter ${what}.`; });
    if (!/^[1-9]\d{5}$/.test(form.pincode.trim())) next.pincode = "Enter a 6-digit pincode.";
    if (form.amount && !(Number(form.amount) > 0)) next.amount = "Enter an amount above zero.";
    if (form.closingDate && form.closingDate < inputDate(Date.now())) next.closingDate = "Choose today or a later date.";
    if (who === "existing" && !contactId) next.contact = "Choose a contact.";
    const newContact = who === "new" ? contactErrors(contact) : {};
    setErrors({ ...next, new: newContact });
    if (Object.keys(next).length || Object.keys(newContact).length) return;

    setBusy(true);
    try {
      let id = contactId;
      if (who === "new") {
        id = (await addContact({ ...contactPayload(contact), customer_company_name: contact.customer_company_name.trim() || form.company.trim() })).contact_id;
        // If the deal itself fails, a retry must reuse this contact instead of adding it again.
        setContacts((rows) => [...rows, { ...contact, contact_id: id }]);
        setContactId(id);
        setWho("existing");
      }
      const { data } = await createDeal(form, id);
      toast.success("Deal added.");
      onClose();
      onCreated(data?.deal_id);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open} onClose={onClose} busy={busy} onSubmit={submit} width={720} icon={BadgeIndianRupee} title="Add a deal" text="A project is created together with the deal."
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><SubmitButton busy={busy}>Add deal</SubmitButton></>}
    >
      <div className="ad-form">
        <Field label="Deal name" required error={errors.name}><input data-autofocus className="dx-input" value={form.name} onChange={set("name")} placeholder="Warehouse, Pune" /></Field>
        <Field label="Client company" required error={errors.company}><input className="dx-input" value={form.company} onChange={set("company")} /></Field>
        <Field wide label="Site address" required error={errors.address}><input className="dx-input" value={form.address} onChange={set("address")} /></Field>
        <Field label="City" required error={errors.city}><input className="dx-input" value={form.city} onChange={set("city")} /></Field>
        <Field label="State" required error={errors.state}><input className="dx-input" value={form.state} onChange={set("state")} /></Field>
        <Field label="Pincode" required error={errors.pincode}><input className="dx-input" inputMode="numeric" maxLength={6} value={form.pincode} onChange={set("pincode")} /></Field>
        <Field label="Amount (₹)" error={errors.amount}><input className="dx-input" type="number" min="0" inputMode="numeric" value={form.amount} onChange={set("amount")} /></Field>
        <Field label="Expected closing date" error={errors.closingDate}><input className="dx-input" type="date" min={inputDate(Date.now())} value={form.closingDate} onChange={set("closingDate")} /></Field>
        <Field wide label="Notes"><textarea className="dx-input" value={form.notes} onChange={set("notes")} /></Field>

        <div className="wide ad-row" style={{ justifyContent: "space-between", flexWrap: "wrap", paddingTop: 16, borderTop: "1px solid var(--line)" }}>
          <b className="ad-strong">Contact person</b>
          <Segmented ariaLabel="Contact" layoutId="deal-contact" value={who} onChange={setWho} options={[{ value: "existing", label: "Saved contact" }, { value: "new", label: "New contact" }]} />
        </div>
        {who === "existing" ? (
          <Field wide label="Contact" required error={errors.contact}>
            <Select value={contactId} onChange={chooseContact}>
              <option value="">Choose a contact</option>
              {contacts.map((c) => <option key={c.contact_id} value={c.contact_id}>{fullName(c)}{c.customer_company_name ? ` (${c.customer_company_name})` : ""}</option>)}
            </Select>
          </Field>
        ) : <ContactFields value={contact} onChange={setContact} errors={errors.new || {}} compact />}
      </div>
    </Modal>
  );
}
