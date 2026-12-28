// Reset password — opened from the emailed link.  Choose a new password -> Sign in.
// Backend: POST /v1/password/reset {token, password} -> 204. The token works once; every session
// is ended and nobody is signed in, so success sends the person back to sign in.
// The token is read from #token=… or ?token=… (whichever the email link uses) and removed from the URL.
import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Lock, TimerOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { resetPassword } from "../../Services/authApi";
import {
  AuthAlert,
  AuthField,
  FieldMessage,
  FormHeader,
  GhostButton,
  IconBadge,
  PasswordMeter,
  PasswordToggle,
  PrimaryButton,
} from "../../Components/Auth/AuthUI";
import { EASE, fadeUp } from "../../Components/Auth/authMotion";
import { MIN_PASSWORD, isDeadToken, takeTokenFromUrl } from "../../Components/Auth/authRules";

const viewVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE, staggerChildren: 0.06 } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.15 } },
};

const ResetPassword = () => {
  const navigate = useNavigate();
  const [token] = useState(takeTokenFromUrl);
  const [stage, setStage] = useState(token ? "form" : "expired"); // form | success | expired
  const [error, setError] = useState(token ? "" : "This reset link is missing its token.");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const pwError = touched.password && password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : "";
  const confirmError = touched.confirm && confirm && confirm !== password ? "Passwords don't match." : "";
  const confirmOk = confirm && confirm === password && password.length >= MIN_PASSWORD;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setTouched({ password: true, confirm: true });
    if (password.length < MIN_PASSWORD || confirm !== password) return;

    setSubmitting(true);
    try {
      await resetPassword({ token, password });
      setPassword("");
      setConfirm("");
      setStage("success");
    } catch (err) {
      console.error("Password reset failed:", err);
      if (isDeadToken(err)) {
        setError("This reset link has expired or has already been used.");
        setStage("expired");
      } else {
        setError(err?.message || "We couldn't reset your password. Please try again.");
        if (err?.code !== "timeout") setConfirm("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const headings = {
    form: ["Choose a new password", "Pick something you haven't used before."],
    success: ["Password updated", undefined],
    expired: ["This link can't be used", undefined],
  };

  return (
    <div>
      <FormHeader title={headings[stage][0]} subtitle={headings[stage][1]} />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={stage} variants={viewVariants} initial="hidden" animate="show" exit="exit" className="tw-space-y-5">
          {stage === "form" && (
            <form onSubmit={handleSubmit} noValidate className="tw-space-y-5">
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthField
                  id="password"
                  icon={Lock}
                  name="password"
                  type={showPw ? "text" : "password"}
                  label="New password"
                  autoComplete="new-password"
                  autoFocus
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  error={pwError}
                  required
                  right={<PasswordToggle visible={showPw} onToggle={() => setShowPw((v) => !v)} />}
                />
                <PasswordMeter password={password} />
              </motion.div>

              <motion.div variants={fadeUp}>
                <AuthField
                  id="confirmPassword"
                  icon={Lock}
                  name="confirm_password"
                  type={showPw ? "text" : "password"}
                  label="Confirm new password"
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
                <PrimaryButton type="submit" loading={submitting} loadingText="Updating…">
                  Reset password
                </PrimaryButton>
              </motion.div>
            </form>
          )}

          {stage === "success" && (
            <>
              <motion.div variants={fadeUp}>
                <IconBadge icon={CheckCircle2} tone="is-ok" />
                <p className="au-note">
                  Your password has been reset and you've been signed out everywhere. Sign in with your new password.
                </p>
              </motion.div>
              <motion.div variants={fadeUp}>
                <PrimaryButton type="button" icon={ArrowRight} onClick={() => navigate("/auth/signin")}>
                  Sign in
                </PrimaryButton>
              </motion.div>
            </>
          )}

          {stage === "expired" && (
            <>
              <IconBadge icon={TimerOff} tone="is-warn" />
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>
              <motion.p variants={fadeUp} className="au-note">
                Reset links work for 30 minutes and only once. Request a new one to continue.
              </motion.p>
              <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-1 tw-gap-3 sm:tw-grid-cols-[1.4fr_1fr]">
                <PrimaryButton type="button" icon={ArrowRight} onClick={() => navigate("/auth/forgot-password")}>
                  Request a new link
                </PrimaryButton>
                <GhostButton type="button" onClick={() => navigate("/auth/signin")}>
                  Sign in
                </GhostButton>
              </motion.div>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {stage === "form" && (
        <p className="au-below">
          <Link to="/auth/signin" className="au-link">
            Back to sign in
          </Link>
        </p>
      )}
    </div>
  );
};

export default ResetPassword;
