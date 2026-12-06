// Forgot password — Enter email -> Reset by email -> Check your inbox.
// The emailed link (valid 30 minutes) opens /reset-password (ResetPassword.jsx).
// Backend: POST /v1/password/forgot — always answers 202, whether or not the address has an account.
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Inbox, Mail, RefreshCw, Send } from "lucide-react";
import { Link } from "react-router-dom";

import { requestPasswordReset } from "../../Services/authApi";
import { AuthAlert, AuthField, FormHeader, GhostButton, PrimaryButton } from "../../Components/Auth/AuthUI";
import { EASE, fadeUp } from "../../Components/Auth/authMotion";

const RESEND_COOLDOWN = 30;
const EMAIL_RE = /^\S+@\S+\.\S+$/;

const viewVariants = {
  hidden: (dir) => ({ opacity: 0, x: dir * 36 }),
  show: { opacity: 1, x: 0, transition: { duration: 0.45, ease: EASE, staggerChildren: 0.06, delayChildren: 0.04 } },
  exit: (dir) => ({ opacity: 0, x: dir * -36, transition: { duration: 0.2 } }),
};

const ForgotPassword = () => {
  const [stage, setStage] = useState("email"); // "email" | "sent"
  const [dir, setDir] = useState(1);
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const emailRef = useRef(null);

  const trimmed = email.trim();
  const emailError =
    touched && (!trimmed ? "Email is required." : !EMAIL_RE.test(trimmed) ? "Enter a valid email address." : "");

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async ({ resend = false } = {}) => {
    setError("");
    setNotice("");
    setSending(true);
    try {
      await requestPasswordReset(trimmed);
      setCooldown(RESEND_COOLDOWN);
      if (resend) {
        setNotice("If this address can be recovered, a new link is on its way.");
      } else {
        setDir(1);
        setStage("sent");
      }
    } catch (err) {
      console.error("Password reset request failed:", err);
      setError(err?.message || "We couldn't send the reset email. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (!trimmed || !EMAIL_RE.test(trimmed)) return;
    send();
  };

  const changeAddress = () => {
    setDir(-1);
    setError("");
    setNotice("");
    setStage("email");
    setTimeout(() => emailRef.current?.focus(), 480);
  };

  return (
    <div>
      <FormHeader
        title={stage === "email" ? "Forgot your password?" : "Check your inbox"}
        subtitle={stage === "email" ? "Enter your email and we'll send you a link to reset it." : undefined}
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
          {stage === "email" && (
            <form onSubmit={handleSubmit} noValidate className="tw-space-y-4">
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
                  Send reset link
                </PrimaryButton>
              </motion.div>
            </form>
          )}

          {stage === "sent" && (
            <>
              <motion.div variants={fadeUp} className="tw-flex tw-flex-col tw-items-center tw-text-center">
                <div className="tw-mb-3 tw-flex tw-h-14 tw-w-14 tw-items-center tw-justify-center tw-rounded-full tw-bg-blue-50 tw-text-[#0072ff]">
                  <Inbox size={26} />
                </div>
                <p className="tw-text-sm tw-leading-relaxed tw-text-slate-600">
                  If <b className="tw-break-all tw-text-slate-900">{trimmed}</b> can be recovered, we've sent a reset link to it.
                </p>
                <p className="tw-mt-2 tw-text-xs tw-text-slate-400">
                  The link works for 30 minutes and only once. Can't see it? Check your spam folder.
                </p>
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
                <AuthAlert tone="info" message={notice} />
              </motion.div>

              <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-1 tw-gap-3 sm:tw-grid-cols-2">
                <GhostButton
                  type="button"
                  icon={cooldown > 0 ? undefined : RefreshCw}
                  onClick={() => send({ resend: true })}
                  disabled={cooldown > 0 || sending}
                  className="disabled:tw-cursor-not-allowed disabled:tw-opacity-60"
                >
                  {sending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
                </GhostButton>
                <GhostButton type="button" icon={ArrowLeft} onClick={changeAddress}>
                  Change address
                </GhostButton>
              </motion.div>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <p className="tw-mt-5 tw-text-center tw-text-sm tw-text-slate-500">
        Remembered it?{" "}
        <Link to="/auth/signin" className="tw-font-semibold tw-text-[#0072ff] hover:tw-text-[#005fd6] hover:tw-underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
};

export default ForgotPassword;