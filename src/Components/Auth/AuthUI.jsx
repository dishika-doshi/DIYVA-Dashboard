// Shared building blocks for the DIYPrefab sign-in / sign-up screens.
import React, { forwardRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { EASE, fadeUp } from "./authMotion";

const BRAND = "tw-bg-[#0072ff] hover:tw-bg-[#005fd6]";

/* ------------------------------------------------------------------
   Logo (remote image with graceful text fallback)
------------------------------------------------------------------- */
export const BrandLogo = () => {
  const [failed, setFailed] = useState(false);
  return (
    <div className="tw-flex tw-items-center tw-gap-3">
      <div className="tw-flex tw-h-12 tw-items-center tw-rounded-xl tw-bg-white tw-px-3 tw-shadow-sm tw-ring-1 tw-ring-slate-200">
        {failed ? (
          <span className="tw-text-lg tw-font-extrabold tw-tracking-tight tw-text-slate-900">
            DIY<span className="tw-text-[#0072ff]">Prefab</span>
          </span>
        ) : (
          <img
            src="https://diyprefab.com/images/logo.png"
            alt="DIYPrefab"
            className="tw-h-9 tw-w-auto"
            onError={() => setFailed(true)}
          />
        )}
      </div>
      <span className="tw-h-6 tw-w-px tw-bg-slate-300" />
      <span className="tw-text-[11px] tw-font-bold tw-uppercase tw-tracking-[0.2em] tw-text-slate-500">
        Admin Console
      </span>
    </div>
  );
};

/* ------------------------------------------------------------------
   Sign-up progress: Create account - Verify email - Set up profile
------------------------------------------------------------------- */
const SIGNUP_STEPS = ["Create account", "Verify email", "Set up profile"];

export const SignupStepper = ({ current }) => (
  <ol className="tw-mb-6 tw-flex tw-items-center tw-justify-center tw-gap-2" aria-label="Sign-up progress">
    {SIGNUP_STEPS.map((label, i) => {
      const step = i + 1;
      const done = step < current;
      const active = step === current;
      return (
        <li key={label} aria-current={active ? "step" : undefined} className="tw-flex tw-items-center tw-gap-2">
          {i > 0 && <span className={`tw-h-px tw-w-4 ${step <= current ? "tw-bg-[#0072ff]" : "tw-bg-slate-300"}`} />}
          <span
            className={`tw-flex tw-h-5 tw-w-5 tw-flex-shrink-0 tw-items-center tw-justify-center tw-rounded-full tw-text-[11px] tw-font-bold ${
              done || active ? "tw-bg-[#0072ff] tw-text-white" : "tw-bg-slate-200 tw-text-slate-500"
            }`}
          >
            {done ? <Check size={12} strokeWidth={3} /> : step}
          </span>
          <span className={`tw-whitespace-nowrap tw-text-xs ${active ? "tw-font-semibold tw-text-slate-900" : "tw-hidden tw-text-slate-500 sm:tw-inline"}`}>
            {label}
          </span>
        </li>
      );
    })}
  </ol>
);

/* ------------------------------------------------------------------
   Round icon above a heading, and the show / hide password button
------------------------------------------------------------------- */
export const IconBadge = ({ icon: Icon, tone = "tw-bg-blue-100/70 tw-text-[#0072ff]" }) => (
  <div className="tw-mb-4 tw-flex tw-justify-center">
    <div className={`tw-flex tw-h-14 tw-w-14 tw-items-center tw-justify-center tw-rounded-full ${tone}`}>
      <Icon size={25} />
    </div>
  </div>
);

export const PasswordToggle = ({ visible, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={visible ? "Hide password" : "Show password"}
    className="tw-flex tw-h-8 tw-w-8 tw-items-center tw-justify-center tw-rounded-lg tw-text-slate-400 hover:tw-bg-slate-100 hover:tw-text-slate-700"
  >
    {visible ? <EyeOff size={17} /> : <Eye size={17} />}
  </button>
);

/* ------------------------------------------------------------------
   Page heading (centered)
------------------------------------------------------------------- */
export const FormHeader = ({ title, subtitle }) => (
  <motion.div variants={fadeUp} className="tw-mb-5 tw-text-center">
    <h1 className="tw-text-2xl tw-font-bold tw-leading-tight tw-tracking-tight tw-text-slate-900">{title}</h1>
    {subtitle && <p className="tw-mt-1.5 tw-text-[13px] tw-leading-relaxed tw-text-slate-500">{subtitle}</p>}
  </motion.div>
);

/* ------------------------------------------------------------------
   Inline error / success message under a field
------------------------------------------------------------------- */
export const FieldMessage = ({ children, tone = "error" }) => (
  <AnimatePresence initial={false}>
    {children && (
      <motion.p
        key={String(children)}
        initial={{ opacity: 0, height: 0, y: -4 }}
        animate={{ opacity: 1, height: "auto", y: 0 }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: 0.2 }}
        className={`tw-overflow-hidden tw-pt-1.5 tw-text-xs tw-font-medium ${
          tone === "success" ? "tw-text-emerald-600" : "tw-text-rose-600"
        }`}
      >
        {children}
      </motion.p>
    )}
  </AnimatePresence>
);

const inputBase =
  "tw-block tw-h-11 tw-w-full tw-rounded-xl tw-border tw-bg-white tw-px-3.5 tw-text-[15px] tw-text-slate-900 tw-outline-none tw-transition-all tw-duration-150 placeholder:tw-text-slate-400 read-only:tw-bg-slate-50 read-only:tw-text-slate-500";

const inputState = (error) =>
  error
    ? "tw-border-rose-400 focus:tw-border-rose-500 focus:tw-shadow-[0_0_0_3px_rgba(244,63,94,0.15)]"
    : "tw-border-slate-300 hover:tw-border-slate-400 focus:tw-border-[#0072ff] focus:tw-shadow-[0_0_0_3px_rgba(0,114,255,0.15)]";

/* ------------------------------------------------------------------
   Text field: label above, optional right-aligned label link and
   trailing slot (e.g. show/hide password)
------------------------------------------------------------------- */
export const AuthField = forwardRef(function AuthField(
  { id, label, labelRight, error, right, icon: Icon, className = "", ...props },
  ref
) {
  return (
    <div className={className}>
      <div className="tw-mb-1.5 tw-flex tw-items-center tw-justify-between">
        <label htmlFor={id} className="tw-text-[13px] tw-font-semibold tw-text-slate-700">
          {label}
        </label>
        {labelRight}
      </div>
      <div className="tw-group tw-relative">
        {Icon && (
          <Icon
            size={17}
            className="tw-pointer-events-none tw-absolute tw-left-3.5 tw-top-1/2 -tw-translate-y-1/2 tw-text-slate-400 tw-transition-colors group-focus-within:tw-text-[#0072ff]"
          />
        )}
        <input ref={ref} id={id} className={`${inputBase} ${inputState(error)} ${Icon ? "tw-pl-10" : ""} ${right ? "tw-pr-11" : ""}`} {...props} />
        {right && <div className="tw-absolute tw-inset-y-0 tw-right-1.5 tw-flex tw-items-center">{right}</div>}
      </div>
      <FieldMessage>{error}</FieldMessage>
    </div>
  );
});

/* ------------------------------------------------------------------
   Native select styled to match (country code)
------------------------------------------------------------------- */
export const AuthSelect = ({ id, label, children, className = "", ...props }) => (
  <div className={className}>
    <label htmlFor={id} className="tw-mb-1.5 tw-block tw-text-[13px] tw-font-semibold tw-text-slate-700">
      {label}
    </label>
    <div className="tw-relative">
      <select
        id={id}
        className={`${inputBase} ${inputState(false)} tw-cursor-pointer tw-appearance-none tw-pr-9`}
        {...props}
      >
        {children}
      </select>
      <svg
        className="tw-pointer-events-none tw-absolute tw-right-3 tw-top-1/2 tw-h-4 tw-w-4 -tw-translate-y-1/2 tw-text-slate-400"
        viewBox="0 0 20 20"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
          clipRule="evenodd"
        />
      </svg>
    </div>
  </div>
);

/* ------------------------------------------------------------------
   Buttons
------------------------------------------------------------------- */
export const PrimaryButton = ({
  children,
  loading = false,
  loadingText = "Please wait…",
  icon: Icon,
  className = "",
  disabled,
  ...props
}) => (
  <motion.button
    whileHover={disabled || loading ? undefined : { y: -1 }}
    whileTap={disabled || loading ? undefined : { scale: 0.985 }}
    disabled={disabled || loading}
    className={`${BRAND} tw-group tw-flex tw-h-11 tw-w-full tw-items-center tw-justify-center tw-gap-2 tw-rounded-xl tw-px-5 tw-text-[15px] tw-font-semibold tw-text-white tw-shadow-[0_1px_2px_rgba(0,40,120,0.25),inset_0_1px_0_rgba(255,255,255,0.18)] tw-transition-colors hover:tw-shadow-[0_6px_16px_-6px_rgba(0,114,255,0.6)] disabled:tw-cursor-not-allowed disabled:tw-opacity-50 ${className}`}
    {...props}
  >
    {loading ? (
      <>
        <Loader2 size={17} className="tw-animate-spin" />
        {loadingText}
      </>
    ) : (
      <>
        {children}
        {Icon && <Icon size={17} className="tw-transition-transform tw-duration-200 group-hover:tw-translate-x-0.5" />}
      </>
    )}
  </motion.button>
);

export const GhostButton = ({ children, icon: Icon, className = "", ...props }) => (
  <motion.button
    whileHover={{ y: -1 }}
    whileTap={{ scale: 0.985 }}
    className={`tw-flex tw-h-11 tw-w-full tw-items-center tw-justify-center tw-gap-2 tw-rounded-xl tw-border tw-border-slate-300 tw-bg-white tw-px-5 tw-text-[15px] tw-font-semibold tw-text-slate-700 hover:tw-bg-slate-50 ${className}`}
    {...props}
  >
    {Icon && <Icon size={17} />}
    {children}
  </motion.button>
);

export const GoogleButton = ({ children, className = "", ...props }) => (
  <motion.button
    type="button"
    whileHover={{ y: -1 }}
    whileTap={{ scale: 0.985 }}
    className={`tw-flex tw-h-10 tw-w-full tw-items-center tw-justify-center tw-gap-3 tw-rounded-lg tw-border tw-border-slate-300 tw-bg-white tw-px-5 tw-text-[15px] tw-font-semibold tw-text-slate-700 hover:tw-bg-slate-50 disabled:tw-cursor-not-allowed disabled:tw-opacity-60 ${className}`}
    {...props}
  >
    <FcGoogle size={20} />
    {children}
  </motion.button>
);

export const OrDivider = ({ children = "or" }) => (
  <div className="tw-flex tw-items-center tw-gap-3">
    <span className="tw-h-px tw-flex-1 tw-bg-slate-200" />
    <span className="tw-text-xs tw-font-medium tw-text-slate-400">{children}</span>
    <span className="tw-h-px tw-flex-1 tw-bg-slate-200" />
  </div>
);

/* ------------------------------------------------------------------
   Animated checkbox
------------------------------------------------------------------- */
export const AuthCheckbox = ({ id, checked, onChange, children }) => (
  <label htmlFor={id} className="tw-group tw-flex tw-cursor-pointer tw-select-none tw-items-center tw-gap-2.5">
    <input id={id} type="checkbox" checked={checked} onChange={onChange} className="tw-sr-only" />
    <span
      className={`tw-flex tw-h-[18px] tw-w-[18px] tw-items-center tw-justify-center tw-rounded tw-border tw-transition-all tw-duration-150 ${
        checked ? "tw-border-[#0072ff] tw-bg-[#0072ff]" : "tw-border-slate-300 tw-bg-white group-hover:tw-border-slate-400"
      }`}
    >
      <AnimatePresence>
        {checked && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 24 }}
            className="tw-flex"
          >
            <Check size={12} strokeWidth={3.5} className="tw-text-white" />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
    <span className="tw-text-[13px] tw-text-slate-600">{children}</span>
  </label>
);

/* ------------------------------------------------------------------
   Alert banner (failed login, info notes)
------------------------------------------------------------------- */
const ALERT_TONES = {
  error: "tw-border-rose-200 tw-bg-rose-50 tw-text-rose-700",
  info: "tw-border-blue-200 tw-bg-blue-50 tw-text-slate-700",
  success: "tw-border-emerald-100 tw-bg-emerald-50 tw-text-emerald-700",
};

export const AuthAlert = ({ message, tone = "error", icon: Icon = AlertCircle }) => (
  <AnimatePresence initial={false}>
    {message && (
      <motion.div
        key={message}
        initial={{ opacity: 0, height: 0, y: -6 }}
        animate={{ opacity: 1, height: "auto", y: 0 }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: 0.25, ease: EASE }}
        className="tw-overflow-hidden"
      >
        <div
          role={tone === "error" ? "alert" : "status"}
          className={`tw-flex tw-items-start tw-gap-2.5 tw-rounded-xl tw-border tw-px-3.5 tw-py-2.5 tw-text-[13px] tw-font-medium ${ALERT_TONES[tone]}`}
        >
          <Icon size={17} className="tw-mt-px tw-flex-shrink-0" />
          <span className="tw-min-w-0 tw-break-words">{message}</span>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);

/* ------------------------------------------------------------------
   Password strength — animated 4-segment meter + checklist
------------------------------------------------------------------- */
export const PasswordMeter = ({ password = "" }) => {
  const rules = [
    { label: "8+ characters", met: password.length >= 8 },
    { label: "Lowercase letter", met: /[a-z]/.test(password) },
    { label: "Uppercase letter", met: /[A-Z]/.test(password) },
    { label: "Number or symbol", met: /[\d\W_]/.test(password) },
  ];
  const score = rules.filter((r) => r.met).length;
  const palette = ["tw-bg-slate-200", "tw-bg-rose-400", "tw-bg-amber-400", "tw-bg-blue-500", "tw-bg-emerald-500"];
  const words = ["", "Weak", "Fair", "Good", "Strong"];

  return (
    <div className="tw-mt-3">
      <div className="tw-flex tw-items-center tw-gap-3">
        <div className="tw-flex tw-flex-1 tw-gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="tw-h-1 tw-flex-1 tw-overflow-hidden tw-rounded-full tw-bg-slate-200">
              <motion.div
                className={`tw-h-full tw-rounded-full ${palette[score]}`}
                initial={false}
                animate={{ width: i < score ? "100%" : "0%" }}
                transition={{ duration: 0.35, ease: EASE, delay: i * 0.04 }}
              />
            </div>
          ))}
        </div>
        <span className="tw-w-12 tw-text-right tw-text-xs tw-font-semibold tw-text-slate-500">{words[score]}</span>
      </div>
      <div className="tw-mt-2.5 tw-grid tw-grid-cols-2 tw-gap-x-3 tw-gap-y-1">
        {rules.map((r) => (
          <div key={r.label} className="tw-flex tw-items-center tw-gap-2">
            <Check
              size={13}
              strokeWidth={3}
              className={`tw-transition-colors tw-duration-300 ${r.met ? "tw-text-emerald-500" : "tw-text-slate-300"}`}
            />
            <span
              className={`tw-text-xs tw-transition-colors tw-duration-300 ${
                r.met ? "tw-text-slate-700" : "tw-text-slate-400"
              }`}
            >
              {r.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------
   Confirmation modal (join existing company / duplicate company name).
   Rendered in a portal: the form card uses a transform, which would
   otherwise trap a `position: fixed` overlay inside the card.
------------------------------------------------------------------- */
export const AuthModal = ({ open, title, children, onCancel, onConfirm, confirmLabel }) =>
  createPortal(
    <div className="auth-root">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="tw-fixed tw-inset-0 tw-z-[999] tw-flex tw-items-center tw-justify-center tw-bg-slate-900/50 tw-p-4 tw-backdrop-blur-sm"
            onMouseDown={onCancel}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              onMouseDown={(e) => e.stopPropagation()}
              className="tw-w-full tw-max-w-md tw-rounded-2xl tw-bg-white tw-p-6 tw-shadow-2xl"
            >
              <h3 className="tw-text-lg tw-font-bold tw-text-slate-900">{title}</h3>
              <div className="tw-mt-2 tw-text-sm tw-leading-relaxed tw-text-slate-600">{children}</div>
              <div className="tw-mt-6 tw-flex tw-justify-end tw-gap-3">
                <button
                  type="button"
                  onClick={onCancel}
                  className="tw-rounded-lg tw-border tw-border-slate-300 tw-bg-white tw-px-4 tw-py-2.5 tw-text-sm tw-font-semibold tw-text-slate-700 hover:tw-bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  className={`${BRAND} tw-rounded-lg tw-px-5 tw-py-2.5 tw-text-sm tw-font-semibold tw-text-white`}
                >
                  {confirmLabel}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
