// Sign-up, step 2 — opened from the link in the DIYPREFAB email (/verify-email#token=...).
//   Click Verify email -> Link still valid?
//       Yes                 -> Choose a password -> Create account -> Password accepted?
//                                  No  -> stay on Choose a password (with the reason)
//                                  Yes -> Account created -> Sign in
//       Expired or used     -> Resend email or change address (back to Check your inbox)
//
// Backend: POST /v1/registrations/verify, /v1/registrations/complete and
// /v1/registrations/resend (wrapped in Services/authApi.js).
import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  MailCheck,
  RefreshCw,
  TimerOff,
  UserRound,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import {
  completeRegistration,
  resendRegistrationVerification,
  verifyRegistrationEmail,
} from "../../Services/authApi";
import {
  AuthAlert,
  AuthField,
  FieldMessage,
  FormHeader,
  GhostButton,
  PasswordMeter,
  PrimaryButton,
} from "../../Components/Auth/AuthUI";
import { EASE, fadeUp } from "../../Components/Auth/authMotion";

const SIGNUP_EMAIL_KEY = "signupEmail"; // same key Signup.jsx writes
const MIN_PASSWORD = 8;
const EMAIL_RE = /^\S+@\S+\.\S+$/;

const viewVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE, staggerChildren: 0.06 } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.15 } },
};

function readTokenFromHash() {
  const hash = window.location.hash || "";
  const fragment = hash.startsWith("#") ? hash.slice(1) : hash;
  return new URLSearchParams(fragment).get("token") || "";
}

function readSavedEmail() {
  try {
    return sessionStorage.getItem(SIGNUP_EMAIL_KEY) || "";
  } catch {
    return "";
  }
}

// FastAPI validation errors arrive as an array in `detail`; turn them into one sentence.
function friendlyMessage(err, fallback) {
  const detail = err?.data?.detail;
  if (Array.isArray(detail) && detail.length) {
    return detail.map((d) => d?.msg).filter(Boolean).join(" ") || fallback;
  }
  return err?.message || fallback;
}

// 4xx that mean "this token is no longer usable" (as opposed to a fixable form error).
const isDeadToken = (err) => [401, 403, 404, 410].includes(err?.status);
const isNetworkError = (err) => !err?.status;

const VerifyEmail = () => {
  const navigate = useNavigate();
  const [emailToken] = useState(readTokenFromHash);

  // ready -> verifying -> setup -> created   |   expired
  const [stage, setStage] = useState(emailToken ? "ready" : "expired");
  const [setupToken, setSetupToken] = useState("");
  const [error, setError] = useState(
    emailToken ? "" : "This link is missing its token, so it can't be used."
  );

  // Choose a password
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Resend / change address
  const [resendEmail, setResendEmail] = useState(readSavedEmail);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");
  const [resendError, setResendError] = useState("");

  /* ---------- Click Verify email ---------- */
  const handleVerify = async () => {
    setError("");
    setStage("verifying");

    // The email token is single-use: take it out of the address bar straight away.
    window.history.replaceState(
      window.history.state,
      document.title,
      `${window.location.pathname}${window.location.search}`
    );

    try {
      const result = await verifyRegistrationEmail(emailToken);
      setSetupToken(result.setup_token);
      setStage("setup"); // Link still valid? -> Yes
    } catch (err) {
      console.error("Email verification failed:", err);
      if (isNetworkError(err)) {
        // Server unreachable: the token wasn't consumed, so let them retry.
        setError("We couldn't reach the server. Check your connection and try again.");
        setStage("ready");
        return;
      }
      // Link still valid? -> Expired or used
      setError(friendlyMessage(err, "This link has expired or has already been used."));
      setStage("expired");
    }
  };

  /* ---------- Click Create account ---------- */
  const nameError = touched.name && !displayName.trim() ? "Enter your name." : "";
  const pwError =
    touched.password && password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : "";
  const confirmError = touched.confirm && confirm && confirm !== password ? "Passwords don't match." : "";
  const confirmOk = confirm && confirm === password && password.length >= MIN_PASSWORD;

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    setTouched({ name: true, password: true, confirm: true });
    if (!displayName.trim() || password.length < MIN_PASSWORD || confirm !== password) return;

    setSubmitting(true);
    try {
      const result = await completeRegistration({
        setup_token: setupToken,
        password,
        display_name: displayName,
      });
      // Swagger documents 202 { status: "accepted" } — Password accepted? -> Yes
      if (result?.status !== "accepted") {
        throw new Error(result?.message || "Your sign-up wasn't accepted. Please try again.");
      }
      setPassword("");
      setConfirm("");
      setSetupToken("");
      try {
        sessionStorage.removeItem(SIGNUP_EMAIL_KEY);
      } catch {
        /* ignore */
      }
      setStage("created");
    } catch (err) {
      console.error("Completing registration failed:", err);
      if (isDeadToken(err)) {
        // The setup session itself ran out — go back to resend / change address.
        setSetupToken("");
        setError("Your setup session has expired. Request a new verification email to continue.");
        setStage("expired");
      } else {
        // Password accepted? -> No: stay here and say why.
        setError(friendlyMessage(err, "We couldn't create your account. Please try again."));
        setConfirm("");
        setTouched((t) => ({ ...t, confirm: false }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- Resend email or change address ---------- */
  const handleResend = async (e) => {
    e.preventDefault();
    setResendNotice("");
    setResendError("");
    const addr = resendEmail.trim();
    if (!addr || !EMAIL_RE.test(addr)) {
      setResendError("Enter a valid email address.");
      return;
    }
    setResending(true);
    try {
      await resendRegistrationVerification(addr);
      try {
        sessionStorage.setItem(SIGNUP_EMAIL_KEY, addr);
      } catch {
        /* ignore */
      }
      setResendNotice(
        "If this address has a pending sign-up, a new link is on its way. Check your inbox and spam folder."
      );
    } catch (err) {
      setResendError(friendlyMessage(err, "We couldn't request a new email. Please try again."));
    } finally {
      setResending(false);
    }
  };

  const eyeButton = (
    <button
      type="button"
      onClick={() => setShowPw((s) => !s)}
      aria-label={showPw ? "Hide password" : "Show password"}
      className="tw-flex tw-h-8 tw-w-8 tw-items-center tw-justify-center tw-rounded-md tw-text-slate-400 hover:tw-bg-slate-100 hover:tw-text-slate-700"
    >
      {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );

  const headings = {
    ready: ["Verify your email", "One click to confirm this is your address."],
    verifying: ["Verifying your email", "This only takes a moment."],
    setup: ["Choose a password", "Your email is verified. Finish creating your account."],
    created: ["Account created", "You're all set."],
    expired: ["This link can't be used", undefined],
  };

  return (
    <div>
      <FormHeader title={headings[stage][0]} subtitle={headings[stage][1]} />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={stage}
          variants={viewVariants}
          initial="hidden"
          animate="show"
          exit="exit"
          className="tw-space-y-4"
        >
          {/* ---------- Click Verify email ---------- */}
          {stage === "ready" && (
            <>
              <motion.div variants={fadeUp} className="tw-flex tw-justify-center">
                <div className="tw-flex tw-h-14 tw-w-14 tw-items-center tw-justify-center tw-rounded-full tw-bg-blue-50 tw-text-[#0072ff]">
                  <MailCheck size={26} />
                </div>
              </motion.div>
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>
              <motion.div variants={fadeUp}>
                <PrimaryButton type="button" icon={ArrowRight} onClick={handleVerify}>
                  Verify email
                </PrimaryButton>
              </motion.div>
            </>
          )}

          {/* ---------- Verifying ---------- */}
          {stage === "verifying" && (
            <motion.div variants={fadeUp} className="tw-flex tw-justify-center tw-py-6">
              <span className="tw-h-10 tw-w-10 tw-animate-spin tw-rounded-full tw-border-4 tw-border-blue-100 tw-border-t-[#0072ff]" />
            </motion.div>
          )}

          {/* ---------- Choose a password -> Create account ---------- */}
          {stage === "setup" && (
            <form onSubmit={handleCreate} noValidate className="tw-space-y-4">
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthField
                  id="displayName"
                  icon={UserRound}
                  name="display_name"
                  label="Your name"
                  autoComplete="name"
                  autoFocus
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  error={nameError}
                  required
                />
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthField
                  id="password"
                  icon={Lock}
                  name="password"
                  type={showPw ? "text" : "password"}
                  label="Password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  error={pwError}
                  right={eyeButton}
                  required
                />
                <PasswordMeter password={password} />
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthField
                  id="confirmPassword"
                  icon={Lock}
                  name="confirm_password"
                  type={showPw ? "text" : "password"}
                  label="Confirm password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
                  error={confirmError}
                  required
                />
                <FieldMessage tone="success">{confirmOk ? "Passwords match." : null}</FieldMessage>
              </motion.div>

              <motion.div variants={fadeUp}>
                <PrimaryButton type="submit" loading={submitting} loadingText="Creating…">
                  Create account
                </PrimaryButton>
              </motion.div>
            </form>
          )}

          {/* ---------- Account created -> Sign in ---------- */}
          {stage === "created" && (
            <>
              <motion.div variants={fadeUp} className="tw-flex tw-flex-col tw-items-center tw-text-center">
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.1 }}
                  className="tw-mb-3 tw-flex tw-h-16 tw-w-16 tw-items-center tw-justify-center tw-rounded-full tw-bg-emerald-50 tw-text-emerald-500"
                >
                  <CheckCircle2 size={32} />
                </motion.div>
                <p className="tw-text-sm tw-leading-relaxed tw-text-slate-600">
                  Your DIYPREFAB account has been created. Sign in with your email and password.
                </p>
                <p className="tw-mt-2 tw-text-xs tw-text-slate-400">
                  If sign-in doesn't work straight away, wait a few seconds and try again.
                </p>
              </motion.div>
              <motion.div variants={fadeUp}>
                <PrimaryButton type="button" icon={ArrowRight} onClick={() => navigate("/auth/signin")}>
                  Sign in
                </PrimaryButton>
              </motion.div>
            </>
          )}

          {/* ---------- Expired or used -> Resend email or change address ---------- */}
          {stage === "expired" && (
            <>
              <motion.div variants={fadeUp} className="tw-flex tw-justify-center">
                <div className="tw-flex tw-h-14 tw-w-14 tw-items-center tw-justify-center tw-rounded-full tw-bg-amber-50 tw-text-amber-500">
                  <TimerOff size={26} />
                </div>
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>

              <motion.p variants={fadeUp} className="tw-text-center tw-text-sm tw-text-slate-500">
                Links expire after a while and work only once. Get a new one below.
              </motion.p>

              <form onSubmit={handleResend} noValidate className="tw-space-y-4">
                <motion.div variants={fadeUp}>
                  <AuthField
                    id="resendEmail"
                    name="email"
                    type="email"
                    label="Email address"
                    placeholder="you@company.com"
                    autoComplete="email"
                    value={resendEmail}
                    onChange={(e) => {
                      setResendEmail(e.target.value);
                      setResendError("");
                    }}
                    error={resendError}
                    required
                  />
                </motion.div>

                <motion.div variants={fadeUp}>
                  <AuthAlert tone="info" message={resendNotice} />
                </motion.div>

                <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-1 tw-gap-3 sm:tw-grid-cols-[1.4fr_1fr]">
                  <PrimaryButton type="submit" icon={RefreshCw} loading={resending} loadingText="Sending…">
                    Resend email
                  </PrimaryButton>
                  <GhostButton type="button" icon={ArrowLeft} onClick={() => navigate("/auth/signup")}>
                    Start over
                  </GhostButton>
                </motion.div>
              </form>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {stage !== "created" && (
        <p className="tw-mt-5 tw-text-center tw-text-sm tw-text-slate-500">
          Already have an account?{" "}
          <Link to="/auth/signin" className="tw-font-semibold tw-text-[#0072ff] hover:tw-text-[#005fd6] hover:tw-underline">
            Sign in
          </Link>
        </p>
      )}
    </div>
  );
};

export default VerifyEmail;