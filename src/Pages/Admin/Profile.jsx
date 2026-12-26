import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRecoilState, useRecoilValue } from "recoil";
import { BadgeCheck, Building2, Camera, Check, KeyRound, Loader2, Mail, MailWarning, Pencil, Phone, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "react-toastify";
import { Field, Panel, PhoneInput, SubmitButton } from "../../Components/Admin/AdminUI";
import { EASE, Elevation, RisingText } from "../../Components/Admin/Motion";
import PasswordDialog from "../../Components/Admin/PasswordDialog";
import ThemeSelector from "../../Components/Shared/ThemeSelector";
import { useAsync } from "../../hooks/useAdminData";
import { getDepartments } from "../../Services/departmentsApi";
import { resendVerification } from "../../Services/authApi";
import { MAX_PHOTO_MB, saveName, saveProfile, uploadProfilePhoto } from "../../Services/profileApi";
import { userDetailsState, userRoleState } from "../../State/User";
import { isName, sentence } from "../../Utils/adminFormat";
import { countryCodes } from "../../Utils/constant";

const ACCESS = { superadmin: "Owner", admin: "Admin", employee: "Employee", partner: "Partner", customer: "Customer" };
const accessLabel = (role) => ACCESS[role] || sentence(role) || "Not set";
const RESEND_WAIT = 30;

export default function AdminProfile() {
  const [user, setUser] = useRecoilState(userDetailsState);
  const role = useRecoilValue(userRoleState);
  const [editing, setEditing] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const departments = useAsync(async () => (await getDepartments()).data || [], []);
  const names = useMemo(() => Object.fromEntries((departments.data || []).map((d) => [d.department_id, d.dept_name])), [departments.data]);
  const mine = (user.departments || []).map((id) => names[id]).filter(Boolean).join(", ");
  const phone = user.phone_numbers?.[0];

  return (
    <div className="ad-page">
      <div className="ad-profile">
        <Pass user={user} setUser={setUser} role={role} />
        <div className="ad-stack" style={{ gap: 20 }}>
          <Panel
            index={1} title="Your details" text={editing ? "Your name is updated everywhere you sign in." : "What your team sees about you."}
            action={!editing && <button type="button" className="dx-btn dx-btn-primary dx-btn-sm" onClick={() => setEditing(true)}><Pencil size={15} /> Edit profile</button>}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={editing ? "edit" : "view"} initial={{ opacity: 0, rotateX: -14, y: 18, transformPerspective: 1100 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} exit={{ opacity: 0, rotateX: 10, y: -12 }} transition={{ duration: 0.38, ease: EASE }}>
                {editing ? <EditForm user={user} setUser={setUser} departments={departments} onDone={() => setEditing(false)} /> : (
                  <dl className="ad-details">
                    <Detail index={0} icon={UserRound} label="First name" value={user.first_name} />
                    <Detail index={1} icon={UserRound} label="Last name" value={user.last_name} />
                    <Detail index={2} wide icon={Mail} label="Email address" value={user.email}><EmailState user={user} /></Detail>
                    <Detail index={3} icon={Phone} label="Phone" value={phone?.phone_number && `+${phone.phone_number_extension} ${phone.phone_number}`} />
                    <Detail index={4} icon={Building2} label="Department" value={departments.loading && !departments.data ? "Loading" : mine} />
                    <Detail index={5} icon={BadgeCheck} label="Role" value={accessLabel(user.role)} />
                    <Detail index={6} icon={ShieldCheck} label="Access level" value={accessLabel(role)} />
                  </dl>
                )}
              </motion.div>
            </AnimatePresence>
          </Panel>
          <Panel index={2} title="Appearance" text="Applies to every page on this device."><ThemeSelector /></Panel>
          <Panel index={3} title="Password" text="Changing it signs you out on every device." action={<button type="button" className="dx-btn dx-btn-ghost" onClick={() => setPasswordOpen(true)}><KeyRound size={16} /> Change password</button>} className="ad-panel--line" />
        </div>
      </div>
      <PasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}

function Detail({ icon: Icon, label, value, wide, index, children }) {
  return (
    <motion.div className={`ad-detail${wide ? " wide" : ""}`} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: EASE, delay: index * 0.05 }}>
      <span className="ad-tile"><Icon size={19} /></span>
      <div style={{ flex: 1, minWidth: 0 }}><dt>{label}</dt><dd>{value || "Not set"}</dd></div>
      {children}
    </motion.div>
  );
}

function EmailState({ user }) {
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  if (user.account_status === "verified") return <span className="dx-chip dx-chip-ok"><Check size={13} /> Verified</span>;
  const send = async () => {
    setBusy(true);
    try {
      await resendVerification(user.email);
      toast.success("Verification email sent. Check your inbox.");
      setWait(RESEND_WAIT);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };
  return <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" disabled={busy || wait > 0} onClick={send}><MailWarning size={15} /> {wait ? `Send again in ${wait}s` : "Verify email"}</button>;
}

/** The identity pass: leans with the pointer and catches the light. */
function Pass({ user, setUser, role }) {
  const picker = useRef(null);
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState("");
  const name = `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email || "";
  const initials = name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const verified = user.account_status === "verified";

  const upload = async (file) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) { toast.error("Choose a PNG, JPG, WebP or GIF picture."); return; }
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) { toast.error(`Choose a picture smaller than ${MAX_PHOTO_MB} MB.`); return; }
    setBusy(true);
    try {
      const profile_url = await uploadProfilePhoto(user.user_id, file);
      setUser((u) => ({ ...u, profile_url }));
      toast.success("Photo updated.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div className="ad-pass-hang" style={{ transformOrigin: "50% -40px" }} initial={{ opacity: 0, y: -160, rotateZ: -9 }} animate={{ opacity: 1, y: 0, rotateZ: 0 }} transition={{ type: "spring", stiffness: 90, damping: 9, delay: 0.1 }}>
      <section className="ad-pass ad-tilt ad-lit" aria-label="Your pass">
        <Elevation />
        <div className="ad-pass-photo">
          <div className="face">
            {user.profile_url && broken !== user.profile_url ? <img src={user.profile_url} alt="" onError={() => setBroken(user.profile_url)} /> : <span aria-hidden="true">{initials}</span>}
            {busy && <span className="busy"><Loader2 size={30} className="dx-spin" /></span>}
          </div>
          <button type="button" aria-label="Change photo" title="Change photo" disabled={busy} onClick={() => picker.current.click()}><Camera size={17} /></button>
          <input ref={picker} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" data-testid="photo-input" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <h1 aria-label={name}><RisingText key={name} text={name} delay={0.35} /></h1>
        <p>{user.organization_name || user.email}</p>
        <dl>
          <div><dt>Account status</dt><dd><span className={`ad-live${verified ? "" : " warn"}`} />{sentence(user.account_status) || "Unknown"}</dd></div>
          <div><dt>Access level</dt><dd><ShieldCheck size={16} color="#e0c07f" />{accessLabel(role)}</dd></div>
        </dl>
      </section>
    </motion.div>
  );
}

function EditForm({ user, setUser, departments, onDone }) {
  const saved = user.phone_numbers?.[0];
  const [form, setForm] = useState({
    first: user.first_name || "", last: user.last_name || "", departments: user.departments || [],
    phone: { phone_number_extension: saved?.phone_number_extension || "91", phone_number: saved?.phone_number || "" },
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setErrors((x) => ({ ...x, [key]: "", all: "" })); };

  const save = async (e) => {
    e.preventDefault();
    const [first_name, last_name] = [form.first.trim(), form.last.trim()];
    const found = {};
    if (!first_name) found.first = "Enter your first name."; else if (!isName(first_name)) found.first = "Use letters only.";
    if (!last_name) found.last = "Enter your last name."; else if (!isName(last_name)) found.last = "Use letters only.";
    if (form.phone.phone_number && form.phone.phone_number.length !== 10) found.phone = "Enter all 10 digits.";
    setErrors(found);
    if (Object.keys(found).length || busy) return;

    const phone_numbers = form.phone.phone_number ? [{ ...form.phone }, ...(user.phone_numbers || []).slice(1)] : (user.phone_numbers || []).slice(1);
    const changes = { first_name, last_name, phone_numbers, departments: form.departments };
    setBusy(true);
    try {
      if (first_name !== user.first_name || last_name !== user.last_name) await saveName(first_name, last_name);
      setUser((u) => ({ ...u, first_name, last_name })); // the name is saved even if the next call fails
      await saveProfile(user.user_id, changes);
      setUser((u) => ({ ...u, ...changes }));
      toast.success("Profile updated.");
      onDone();
    } catch (error) {
      setErrors({ all: error.message || "Your changes weren't saved. Please try again." });
      setBusy(false);
    }
  };

  const toggle = (id) => set("departments", form.departments.includes(id) ? form.departments.filter((d) => d !== id) : [...form.departments, id]);

  return (
    <form onSubmit={save} noValidate className="ad-form">
      <Field label="First name" required error={errors.first}><input className="dx-input" autoFocus autoComplete="given-name" maxLength={60} value={form.first} onChange={(e) => set("first", e.target.value)} /></Field>
      <Field label="Last name" required error={errors.last}><input className="dx-input" autoComplete="family-name" maxLength={60} value={form.last} onChange={(e) => set("last", e.target.value)} /></Field>
      <Field label="Phone" wide error={errors.phone}><PhoneInput codes={countryCodes} value={form.phone} onChange={(v) => set("phone", v)} /></Field>
      <div className="wide" role="group" aria-labelledby="dept-label">
        <span className="ad-field-label" id="dept-label">Departments</span>
        {departments.error && <span className="ad-field-error" role="alert">{departments.error} <button type="button" className="ad-link" onClick={departments.reload}>Try again</button></span>}
        <div className="ad-picks">
          {(departments.data || []).map((d) => {
            const on = form.departments.includes(d.department_id);
            return <button key={d.department_id} type="button" className="ad-pick" aria-pressed={on} onClick={() => toggle(d.department_id)}>{on && <Check size={14} />}{d.dept_name}</button>;
          })}
        </div>
      </div>
      {errors.all && <p className="wide ad-field-error" role="alert" style={{ margin: 0 }}>{errors.all}</p>}
      <div className="wide ad-row" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="dx-btn dx-btn-ghost" onClick={onDone} disabled={busy}>Discard changes</button>
        <SubmitButton busy={busy}>Save profile</SubmitButton>
      </div>
    </form>
  );
}
