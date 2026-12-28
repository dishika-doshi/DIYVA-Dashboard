// Shared building blocks for the sign-in / sign-up screens. Styles: src/Layouts/auth.css.
import { forwardRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { EASE, fadeUp } from "./authMotion";

/* ---------- Sign-up progress ---------- */
const SIGNUP_STEPS = ["Create account", "Verify email", "Set up profile"];

export const SignupStepper = ({ current }) => {
  return (
    <ol className="au-steps" aria-label="Sign-up progress">
      {SIGNUP_STEPS.map((label, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li key={label} aria-current={active ? "step" : undefined} className={done ? "is-done" : active ? "is-now" : undefined}>
            <span className="au-step-bar">
              <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: done || active ? 1 : 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.15 + i * 0.12 }} />
            </span>
            <span className="au-step-name">{done && <Check size={13} strokeWidth={3} aria-label="Done" />}{label}</span>
          </li>
        );
      })}
    </ol>
  );
};

/* ---------- Icon above a heading, show / hide password ---------- */
export const IconBadge = ({ icon: Icon, tone = "" }) => (
  <motion.div className={`au-badge ${tone}`} initial={{ scale: 0, rotate: -35 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 230, damping: 15, delay: 0.1 }}>
    <Icon size={26} />
  </motion.div>
);

export const PasswordToggle = ({ visible, onToggle }) => (
  <button type="button" onClick={onToggle} aria-label={visible ? "Hide password" : "Show password"} className="au-eye">
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={visible ? "on" : "off"} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.14 }}>
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </motion.span>
    </AnimatePresence>
  </button>
);

export const FormHeader = ({ title, subtitle }) => (
  <motion.div variants={fadeUp} className="au-head">
    <h1>{title}</h1>
    {subtitle && <p>{subtitle}</p>}
  </motion.div>
);

/* ---------- Fields ---------- */
export const FieldMessage = ({ children, tone = "error", id }) => (
  <AnimatePresence initial={false}>
    {children && (
      <motion.p
        key={String(children)} id={id} className={`au-msg is-${tone}`}
        initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }}
      >
        <span>{children}</span>
      </motion.p>
    )}
  </AnimatePresence>
);

export const AuthField = forwardRef(function AuthField({ id, label, error, right, icon: Icon, className = "", ...props }, ref) {
  return (
    <div className={`au-field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <div className={`au-input${error ? " is-bad" : ""}${Icon ? " has-icon" : ""}${right ? " has-right" : ""}`}>
        {Icon && <Icon size={18} className="au-input-icon" aria-hidden="true" />}
        <input ref={ref} id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...props} />
        {right}
      </div>
      <FieldMessage id={`${id}-error`}>{error}</FieldMessage>
    </div>
  );
});

export const AuthCheckbox = ({ id, checked, onChange, children }) => (
  <label htmlFor={id} className="au-check">
    <input id={id} type="checkbox" checked={checked} onChange={onChange} />
    <span className="au-box"><Check size={13} strokeWidth={3.5} /></span>
    <span>{children}</span>
  </label>
);

/* ---------- Buttons ---------- */
export const PrimaryButton = ({ children, loading = false, loadingText = "Please wait…", icon: Icon, className = "", disabled, ...props }) => (
  <motion.button whileTap={disabled || loading ? undefined : { scale: 0.98 }} disabled={disabled || loading} className={`au-btn au-btn--main ${className}`} {...props}>
    {loading ? <><Loader2 size={18} className="tw-animate-spin" />{loadingText}</> : <>{children}{Icon && <Icon size={18} className="au-btn-icon" />}</>}
  </motion.button>
);

export const GhostButton = ({ children, icon: Icon, className = "", ...props }) => (
  <motion.button whileTap={{ scale: 0.98 }} className={`au-btn au-btn--ghost ${className}`} {...props}>
    {Icon && <Icon size={17} />}{children}
  </motion.button>
);

/* ---------- Banner (failed login, notes) ---------- */
export const AuthAlert = ({ message, tone = "error", icon: Icon = AlertCircle }) => (
  <AnimatePresence initial={false}>
    {message && (
      <motion.div
        key={message} className="au-alert-wrap"
        initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE }}
      >
        <div role={tone === "error" ? "alert" : "status"} className={`au-alert is-${tone}`}><Icon size={18} /><span>{message}</span></div>
      </motion.div>
    )}
  </AnimatePresence>
);

/* ---------- Password strength ---------- */
export const PasswordMeter = ({ password = "" }) => {
  const rules = [
    { label: "8+ characters", met: password.length >= 8 },
    { label: "Lowercase letter", met: /[a-z]/.test(password) },
    { label: "Uppercase letter", met: /[A-Z]/.test(password) },
    { label: "Number or symbol", met: /[\d\W_]/.test(password) },
  ];
  const score = rules.filter((r) => r.met).length;
  return (
    <div className="au-meter" data-score={score}>
      <div className="au-meter-row">
        {[0, 1, 2, 3].map((i) => (
          <span key={i}><motion.i initial={false} animate={{ scaleX: i < score ? 1 : 0 }} transition={{ duration: 0.35, ease: EASE, delay: i * 0.04 }} /></span>
        ))}
        <b>{["", "Weak", "Fair", "Good", "Strong"][score]}</b>
      </div>
      <ul>{rules.map((r) => <li key={r.label} className={r.met ? "is-met" : undefined}><Check size={13} strokeWidth={3} />{r.label}</li>)}</ul>
    </div>
  );
};
