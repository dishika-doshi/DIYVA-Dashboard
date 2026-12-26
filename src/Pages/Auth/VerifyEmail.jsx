// Sign-up, steps 2 and 3 (/verify-email).
//   sent   -> "Check your email": waiting for the link, resend, or paste the link / code
//   ready  -> opened from the email link (#token=... or ?token=...)
//   setup  -> email verified: name and password
// Finishing sends the person to sign in with their email filled in.
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, KeyRound, Lock, Mail, MailCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { completeRegistration, resendVerification, verifyEmail } from "../../Services/authApi";
import { extractToken } from "../../Services/organizationAccess";
import {
  AuthAlert, AuthCheckbox, AuthField, FormHeader, IconBadge, PasswordMeter, PasswordToggle, PrimaryButton, SignupStepper,
} from "../../Components/Auth/AuthUI";
import { fadeUp, staggerContainer } from "../../Components/Auth/authMotion";
import { EMAIL_RE, MIN_PASSWORD, SIGNUP_EMAIL_KEY, isDeadToken, takeTokenFromUrl } from "../../Components/Auth/authRules";

const RESEND_SECONDS = 60;
const linkClass = "tw-font-semibold tw-text-[#0072ff] hover:tw-underline disabled:tw-cursor-not-allowed disabled:tw-text-slate-400 disabled:tw-no-underline";

const VerifyEmail = () => {
  const navigate = useNavigate();
  const [linkToken, setLinkToken] = useState(takeTokenFromUrl);
  const [stage, setStage] = useState(linkToken ? "ready" : "sent");
  const [knownEmail] = useState(() => sessionStorage.getItem(SIGNUP_EMAIL_KEY) || "");
  const [email, setEmail] = useState(knownEmail);
  const [code, setCode] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(knownEmail && !linkToken ? RESEND_SECONDS : 0);

  const [form, setForm] = useState({ first: "", last: "", password: "", confirm: "", agreed: false });
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setError(""); };

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verify = async (token) => {
    setError("");
    setNotice("");
    if (!token) { setError("Paste the link or code from the email."); return; }
    setBusy(true);
    try {
      setSetupToken((await verifyEmail(token)).setup_token);
      setStage("setup");
    } catch (err) {
      if (isDeadToken(err) || err.status === 422) {
        setError("That link or code has expired or was already used. Request a new one below.");
        setLinkToken("");
        setStage("sent");
      } else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError("");
    setNotice("");
    if (!EMAIL_RE.test(email.trim())) { setError("Enter the email address you signed up with."); return; }
    setResending(true);
    try {
      await resendVerification(email);
      sessionStorage.setItem(SIGNUP_EMAIL_KEY, email.trim());
      setNotice("If this address has a pending sign-up, a new email is on its way.");
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  };

  const problems = {
    first: form.first.trim() ? "" : "Enter your first name.",
    last: form.last.trim() ? "" : "Enter your last name.",
    password: form.password.length >= MIN_PASSWORD ? "" : `Use at least ${MIN_PASSWORD} characters.`,
    confirm: form.confirm === form.password ? "" : "Passwords don't match.",
    agreed: form.agreed ? "" : "Accept the terms to continue.",
  };
  const show = (key) => (submitted ? problems[key] : "");

  const finish = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setError("");
    if (Object.values(problems).some(Boolean)) return;
    setBusy(true);
    try {
      await completeRegistration({ setupToken, password: form.password, displayName: `${form.first.trim()} ${form.last.trim()}` });
      navigate("/auth/signin?notice=account-ready", { replace: true });
    } catch (err) {
      if (isDeadToken(err)) {
        setSetupToken("");
        setStage("sent");
        setError("Your setup session expired. Request a new verification email to continue.");
      } else setError(err.message);
      setBusy(false);
    }
  };

  if (stage === "setup") {
    return (
      <motion.div key="setup" variants={staggerContainer} initial="hidden" animate="show">
        <SignupStepper current={3} />
        <FormHeader title="Complete your profile" subtitle="Tell us your name and choose a password to finish." />
        <form onSubmit={finish} noValidate className="tw-space-y-4">
          <AuthAlert tone="success" icon={CheckCircle2} message={knownEmail ? `Email verified — ${knownEmail}` : "Email verified"} />
          <AuthAlert message={error} />
          <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-1 tw-gap-4 sm:tw-grid-cols-2">
            <AuthField id="first" label="First name" autoComplete="given-name" autoFocus maxLength={120} value={form.first} onChange={set("first")} error={show("first")} required />
            <AuthField id="last" label="Last name" autoComplete="family-name" maxLength={120} value={form.last} onChange={set("last")} error={show("last")} required />
          </motion.div>
          <motion.div variants={fadeUp}>
            <AuthField
              id="password" icon={Lock} type={showPassword ? "text" : "password"} label="Password" placeholder="At least 8 characters"
              autoComplete="new-password" maxLength={1024} value={form.password} onChange={set("password")} error={show("password")} required
              right={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
            />
            <PasswordMeter password={form.password} />
          </motion.div>
          <motion.div variants={fadeUp}>
            <AuthField
              id="confirm" icon={Lock} type={showPassword ? "text" : "password"} label="Confirm password"
              autoComplete="new-password" value={form.confirm} onChange={set("confirm")} error={show("confirm")} required
            />
          </motion.div>
          <motion.div variants={fadeUp}>
            <AuthCheckbox id="agreed" checked={form.agreed} onChange={() => setForm((f) => ({ ...f, agreed: !f.agreed }))}>
              I agree to the Terms of Service and Privacy Policy
            </AuthCheckbox>
            {show("agreed") && <p className="tw-mt-1.5 tw-text-xs tw-font-medium tw-text-rose-600">{problems.agreed}</p>}
          </motion.div>
          <PrimaryButton type="submit" icon={ArrowRight} loading={busy} loadingText="Finishing…">Finish setup</PrimaryButton>
        </form>
      </motion.div>
    );
  }

  if (stage === "ready") {
    return (
      <motion.div key="ready" variants={staggerContainer} initial="hidden" animate="show">
        <SignupStepper current={2} />
        <IconBadge icon={MailCheck} />
        <FormHeader title="Verify your email" subtitle="Confirm that this is your address to continue." />
        <div className="tw-space-y-4">
          <AuthAlert message={error} />
          <PrimaryButton type="button" icon={ArrowRight} loading={busy} loadingText="Verifying…" onClick={() => verify(linkToken)}>
            Verify email
          </PrimaryButton>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div key="sent" variants={staggerContainer} initial="hidden" animate="show">
      <SignupStepper current={2} />
      <IconBadge icon={Mail} />
      <FormHeader
        title="Check your email"
        subtitle={knownEmail
          ? <>We sent a verification email to <b className="tw-break-all tw-font-semibold tw-text-slate-700">{knownEmail}</b>. Open the link in it, or paste it below.</>
          : "Open the link in your verification email, or paste it below."}
      />
      <form onSubmit={(e) => { e.preventDefault(); verify(extractToken(code)); }} noValidate className="tw-space-y-4">
        <AuthAlert message={error} />
        <AuthAlert tone="success" icon={CheckCircle2} message={notice} />
        {!knownEmail && (
          <AuthField id="resend-email" icon={Mail} type="email" label="Email address" placeholder="you@company.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        )}
        <AuthField
          id="code" icon={KeyRound} label="Verification link or code" placeholder="Paste it here" autoComplete="one-time-code"
          value={code} onChange={(e) => { setCode(e.target.value); setError(""); }}
        />
        <PrimaryButton type="submit" loading={busy} loadingText="Verifying…">Verify email</PrimaryButton>
      </form>
      <p className="tw-mt-5 tw-text-center tw-text-sm tw-text-slate-500">
        Didn&apos;t get it?{" "}
        <button type="button" onClick={resend} disabled={cooldown > 0 || resending} className={linkClass}>
          {resending ? "Sending…" : cooldown > 0 ? `Resend in ${Math.floor(cooldown / 60)}:${String(cooldown % 60).padStart(2, "0")}` : "Resend email"}
        </button>
        <span className="tw-mx-2 tw-text-slate-300">·</span>
        <Link to="/auth/signup" className={linkClass}>Change address</Link>
      </p>
    </motion.div>
  );
};

export default VerifyEmail;
