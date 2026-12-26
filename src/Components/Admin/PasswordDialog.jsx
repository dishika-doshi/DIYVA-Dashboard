import { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { Field, Modal, SubmitButton } from "./AdminUI";
import { MIN_PASSWORD } from "../Auth/authRules";
import { changePassword } from "../../Services/authApi";
import { clearCredentials, withAccessToken } from "../../Services/authSession";

const EMPTY = { current: "", next: "", again: "" };

/** Changes the password on the Auth Service, which then ends every session, this one included. */
export default function PasswordDialog({ open, onClose }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setForm(EMPTY); setErrors({}); setShown(false); } }, [open]);

  const save = async () => {
    const found = {};
    if (!form.current) found.current = "Enter your current password.";
    if (form.next.length < MIN_PASSWORD) found.next = `Use at least ${MIN_PASSWORD} characters.`;
    else if (form.next === form.current) found.next = "Choose a password you aren't using now.";
    if (form.again !== form.next) found.again = "The passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await withAccessToken((token) => changePassword(token, { currentPassword: form.current, newPassword: form.next }));
      clearCredentials();
      window.location.assign("/auth/signin?notice=password-changed");
    } catch (error) {
      setErrors(error.code === "invalid_credentials" ? { current: "That isn't your current password." } : { next: error.message || "The password wasn't changed." });
      setBusy(false);
    }
  };

  const field = (key, label, autoComplete, extra) => (
    <Field label={label} required wide error={errors[key]} hint={key === "next" ? `At least ${MIN_PASSWORD} characters` : undefined}>
      <input className="dx-input" type={shown ? "text" : "password"} autoComplete={autoComplete} value={form[key]} disabled={busy} onChange={(e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setErrors((x) => ({ ...x, [key]: "" })); }} {...extra} />
    </Field>
  );

  return (
    <Modal
      open={open} onClose={onClose} busy={busy} onSubmit={save} width={480} icon={KeyRound} title="Change password" text="You will be signed out on every device and sign in again."
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Keep current</button><SubmitButton busy={busy}>Change password</SubmitButton></>}
    >
      <div className="ad-form">
        {field("current", "Current password", "current-password", { "data-autofocus": true })}
        {field("next", "New password", "new-password")}
        {field("again", "New password again", "new-password")}
        <button type="button" className="ad-more wide" aria-pressed={shown} onClick={() => setShown((s) => !s)}>{shown ? <EyeOff size={17} /> : <Eye size={17} />} {shown ? "Hide" : "Show"} passwords</button>
      </div>
    </Modal>
  );
}
