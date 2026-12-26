/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from "react";
import { Contact, Plus, X } from "lucide-react";
import { toast } from "react-toastify";
import { Field, Modal, PhoneInput, SubmitButton, TagInput } from "./AdminUI";
import { countryCodes } from "../../Utils/constant";
import { addContact, updateContact } from "../../Services/contactsApi";
import { isEmail, isName } from "../../Utils/adminFormat";

const emptyPhone = () => ({ phone_number_extension: "91", phone_number: "" });
export const emptyContact = () => ({ first_name: "", last_name: "", email: "", position: "", customer_company_name: "", notes: "", tags: [], phone_number: [emptyPhone()] });

export function contactErrors(c, { editing = false } = {}) {
  const errors = {};
  ["first_name", "last_name"].forEach((key) => {
    if (!c[key].trim()) errors[key] = `Enter a ${key.replace("_", " ")}.`;
    else if (!isName(c[key])) errors[key] = "Use letters only.";
  });
  if (!editing && !isEmail(c.email)) errors.email = "Enter a valid email address.";
  c.phone_number.forEach((p, i) => { if (!/^\d{10}$/.test(p.phone_number)) errors[`phone${i}`] = "Enter a 10-digit phone number."; });
  if (c.phone_number[1] && c.phone_number[1].phone_number === c.phone_number[0].phone_number) errors.phone1 ||= "This is the same as the first number.";
  return errors;
}

export const contactPayload = (c, { editing = false } = {}) => ({
  first_name: c.first_name.trim(), last_name: c.last_name.trim(), position: c.position.trim(), customer_company_name: c.customer_company_name.trim(),
  notes: c.notes.trim(), tags: c.tags, phone_number: c.phone_number,
  ...(!editing && { email: c.email.trim().toLowerCase() }),
});

export function ContactFields({ value, onChange, errors, editing, compact }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  const setPhones = (phone_number) => onChange({ ...value, phone_number });
  return (
    <>
      <Field label="First name" required error={errors.first_name}><input data-autofocus={compact ? undefined : true} className="dx-input" value={value.first_name} onChange={set("first_name")} /></Field>
      <Field label="Last name" required error={errors.last_name}><input className="dx-input" value={value.last_name} onChange={set("last_name")} /></Field>
      <Field label="Email" required error={errors.email} hint={editing ? "The email can't be changed." : undefined} wide={!compact}><input className="dx-input" type="email" disabled={editing} value={value.email} onChange={set("email")} /></Field>
      {value.phone_number.map((phone, i) => (
        <div key={i} className={compact ? undefined : "wide"} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Field label={i ? "Second phone" : "Phone"} required error={errors[`phone${i}`]}>
              <PhoneInput codes={countryCodes} value={phone} onChange={(next) => setPhones(value.phone_number.map((p, j) => (j === i ? next : p)))} />
            </Field>
          </div>
          {i > 0 && <button type="button" className="ad-icon-btn danger" style={{ marginTop: 29 }} aria-label="Remove second phone" onClick={() => setPhones(value.phone_number.slice(0, 1))}><X size={17} /></button>}
        </div>
      ))}
      {!compact && (
        <>
          {value.phone_number.length < 2 && <div className="wide" style={{ marginTop: -6 }}><button type="button" className="ad-link ad-row" style={{ gap: 5, fontSize: 13.5 }} onClick={() => setPhones([...value.phone_number, emptyPhone()])}><Plus size={15} /> Add another number</button></div>}
          <Field label="Company"><input className="dx-input" value={value.customer_company_name} onChange={set("customer_company_name")} /></Field>
          <Field label="Position"><input className="dx-input" value={value.position} onChange={set("position")} /></Field>
          <Field wide label="Tags"><TagInput value={value.tags} onChange={(tags) => onChange({ ...value, tags })} /></Field>
          <Field wide label="Notes"><textarea className="dx-input" value={value.notes} onChange={set("notes")} /></Field>
        </>
      )}
    </>
  );
}

export function ContactFormModal({ open, contact, onClose, onSaved }) {
  const editing = Boolean(contact);
  const [form, setForm] = useState(emptyContact);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const blank = emptyContact();
    const saved = Object.fromEntries(Object.keys(blank).map((k) => [k, contact?.[k] ?? blank[k]]));
    setForm({ ...saved, phone_number: saved.phone_number?.length ? saved.phone_number : blank.phone_number });
    setErrors({});
  }, [open, contact]);

  const submit = async () => {
    const found = contactErrors(form, { editing });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (editing) await updateContact(contact.contact_id, contactPayload(form, { editing }));
      else await addContact(contactPayload(form));
      toast.success(editing ? "Contact updated." : "Contact added.");
      onClose();
      onSaved();
    } catch (error) {
      if (error.status === 409 && !editing) setErrors({ email: error.message });
      else toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open} onClose={onClose} busy={busy} onSubmit={submit} icon={Contact} title={editing ? "Edit contact" : "Add a contact"}
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><SubmitButton busy={busy}>{editing ? "Save changes" : "Add contact"}</SubmitButton></>}
    >
      <div className="ad-form"><ContactFields value={form} onChange={setForm} errors={errors} editing={editing} /></div>
    </Modal>
  );
}
