// Sign-up, step 1 of the email-verified flow:
//   Create account -> Enter email -> Send verification email -> Check your inbox
//   -> (Open the DIYPREFAB email link  |  Resend email or change address)
// The link in the email opens /verify-email (see VerifyEmail.jsx) which handles
// Verify email -> Choose a password -> Account created -> Sign in.
//
// Backend: POST /v1/registrations and POST /v1/registrations/resend
// (both wrapped in Services/authApi.js).
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ExternalLink, Inbox, Mail, RefreshCw, Send } from "lucide-react";
import { Link } from "react-router-dom";

import { requestRegistration, resendRegistrationVerification } from "../../Services/authApi";
import {
  AuthAlert,
  AuthField,
  FormHeader,
  GhostButton,
  PrimaryButton,
} from "../../Components/Auth/AuthUI";
import { EASE, fadeUp } from "../../Components/Auth/authMotion";

export const SIGNUP_EMAIL_KEY = "signupEmail"; // read by VerifyEmail to prefill "resend"
const RESEND_COOLDOWN = 30; // seconds

const EMAIL_RE = /^\S+@\S+\.\S+$/;

// "Open inbox" shortcut for the common providers; hidden for anything else.
const INBOX_LINKS = {
  "gmail.com": ["Open Gmail", "https://mail.google.com"],
  "googlemail.com": ["Open Gmail", "https://mail.google.com"],
  "outlook.com": ["Open Outlook", "https://outlook.live.com/mail"],
  "hotmail.com": ["Open Outlook", "https://outlook.live.com/mail"],
  "live.com": ["Open Outlook", "https://outlook.live.com/mail"],
  "yahoo.com": ["Open Yahoo Mail", "https://mail.yahoo.com"],
  "yahoo.in": ["Open Yahoo Mail", "https://mail.yahoo.com"],
  "icloud.com": ["Open iCloud Mail", "https://www.icloud.com/mail"],
};

const viewVariants = {
  hidden: (dir) => ({ opacity: 0, x: dir * 36 }),
  show: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.45, ease: EASE, staggerChildren: 0.06, delayChildren: 0.04 },
  },
  exit: (dir) => ({ opacity: 0, x: dir * -36, transition: { duration: 0.2 } }),
};

const saveEmail = (email) => {
  try {
    sessionStorage.setItem(SIGNUP_EMAIL_KEY, email);
  } catch {
    /* storage can be blocked — the flow still works */
  }
};

const readEmail = () => {
  try {
    return sessionStorage.getItem(SIGNUP_EMAIL_KEY) || "";
  } catch {
    return "";
  }
};

const SignUp = () => {
  const [stage, setStage] = useState("email"); // "email" | "sent"
  const [dir, setDir] = useState(1);
  const [email, setEmail] = useState(readEmail);
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const emailRef = useRef(null);

  const trimmed = email.trim();
  const emailError = touched && (!trimmed ? "Email is required." : !EMAIL_RE.test(trimmed) ? "Enter a valid email address." : "");

  // Resend cooldown ticker
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const goTo = (next, direction) => {
    setDir(direction);
    setError("");
    setNotice("");
    setStage(next);
  };

  // "Click Send verification email"
  const handleSend = async (e) => {
    e.preventDefault();
    setTouched(true);
    setError("");
    if (!trimmed || !EMAIL_RE.test(trimmed)) return;

    setSending(true);
    try {
      await requestRegistration(trimmed);
      saveEmail(trimmed);
      setCooldown(RESEND_COOLDOWN);
      goTo("sent", 1);
    } catch (err) {
      console.error("Registration request failed:", err);
      setError(err?.message || "We couldn't send the verification email. Please try again.");
    } finally {
      setSending(false);
    }
  };

  // "Resend email"
  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError("");
    setNotice("");
    setResending(true);
    try {
      await resendRegistrationVerification(trimmed);
      setCooldown(RESEND_COOLDOWN);
      // The service answers generically on purpose, so we don't promise delivery.
      setNotice("If this address has a pending sign-up, a new email is on its way.");
    } catch (err) {
      console.error("Resend failed:", err);
      setError(err?.message || "We couldn't resend the email. Please try again.");
    } finally {
      setResending(false);
    }
  };

  // "change address"
  const handleChangeAddress = () => {
    goTo("email", -1);
    setTimeout(() => emailRef.current?.focus(), 480);
  };

  const domain = trimmed.split("@")[1]?.toLowerCase();
  const inbox = INBOX_LINKS[domain];

  return (
    <div>
      <FormHeader
        title={stage === "email" ? "Create your account" : "Check your inbox"}
        subtitle={
          stage === "email"
            ? "Enter your email and we'll send you a link to verify it."
            : undefined
        }
      />

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div
          key={stage}
          custom={dir}
          variants={viewVariants}
          initial="hidden"
          animate="show"
          exit="exit"
          className="tw-space-y-4"
        >
          {/* ---------- Enter email -> Send verification email ---------- */}
          {stage === "email" && (
            <form onSubmit={handleSend} noValidate className="tw-space-y-4">
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthField
                  ref={emailRef}
                  id="email"
                  icon={Mail}
                  name="email"
                  type="email"
                  label="Email address"
                  placeholder="you@company.com"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  onBlur={() => setTouched(true)}
                  error={emailError}
                  required
                />
              </motion.div>

              <motion.div variants={fadeUp}>
                <PrimaryButton type="submit" icon={Send} loading={sending} loadingText="Sending…">
                  Send verification email
                </PrimaryButton>
              </motion.div>
            </form>
          )}

          {/* ---------- Check your inbox ---------- */}
          {stage === "sent" && (
            <>
              <motion.div variants={fadeUp} className="tw-flex tw-flex-col tw-items-center tw-text-center">
                <div className="tw-mb-3 tw-flex tw-h-14 tw-w-14 tw-items-center tw-justify-center tw-rounded-full tw-bg-blue-50 tw-text-[#0072ff]">
                  <Inbox size={26} />
                </div>
                <p className="tw-text-sm tw-leading-relaxed tw-text-slate-600">
                  We sent a verification link to
                  <br />
                  <b className="tw-break-all tw-text-slate-900">{trimmed}</b>
                </p>
                <p className="tw-mt-2 tw-text-xs tw-text-slate-400">
                  Open the DIYPREFAB email and click the link to continue. Can't see it? Check your spam folder.
                </p>
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
                <AuthAlert tone="info" message={notice} />
              </motion.div>

              {inbox && (
                <motion.div variants={fadeUp}>
                  <a href={inbox[1]} target="_blank" rel="noopener noreferrer" className="tw-block">
                    <PrimaryButton type="button" icon={ExternalLink}>
                      {inbox[0]}
                    </PrimaryButton>
                  </a>
                </motion.div>
              )}

              <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-1 tw-gap-3 sm:tw-grid-cols-2">
                <GhostButton
                  type="button"
                  icon={cooldown > 0 ? undefined : RefreshCw}
                  onClick={handleResend}
                  disabled={cooldown > 0 || resending}
                  className="disabled:tw-cursor-not-allowed disabled:tw-opacity-60"
                >
                  {resending ? "Resending…" : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
                </GhostButton>
                <GhostButton type="button" icon={ArrowLeft} onClick={handleChangeAddress}>
                  Change address
                </GhostButton>
              </motion.div>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <p className="tw-mt-5 tw-text-center tw-text-sm tw-text-slate-500">
        Already have an account?{" "}
        <Link to="/auth/signin" className="tw-font-semibold tw-text-[#0072ff] hover:tw-text-[#005fd6] hover:tw-underline">
          Sign in
        </Link>
      </p>
    </div>
  );
};

export default SignUp;