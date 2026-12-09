import { useState } from "react";
import { CheckCircle2, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import { signupWithAuthService } from "../../Services/authApi";
import { AuthAlert, AuthField, FormHeader, PrimaryButton } from "../../Components/Auth/AuthUI";
import { fadeUp, staggerContainer } from "../../Components/Auth/authMotion";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

const SignUp = () => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState("");

  const email = form.email.trim();
  const emailError = touched && (!email ? "Email is required." : !EMAIL_RE.test(email) ? "Enter a valid email address." : "");
  const passwordError = touched && form.password.length < 8 ? "Password must be at least 8 characters." : "";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched(true);
    setError("");
    if (!EMAIL_RE.test(email) || form.password.length < 8) return;

    setLoading(true);
    try {
      await signupWithAuthService({ email, password: form.password });
      setCreated(true);
    } catch (err) {
      setError(err?.message || "We couldn't create your account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (created) {
    return (
      <div>
        <FormHeader title="Account created" subtitle="Your account is ready. Sign in with your email and password." />
        <div className="tw-mb-5 tw-flex tw-items-center justify-center tw-gap-2 tw-text-sm tw-text-emerald-700">
          <CheckCircle2 size={18} /> <span className="tw-break-all">{email}</span>
        </div>
        <Link to="/auth/signin" className="tw-block">
          <PrimaryButton type="button">Continue to sign in</PrimaryButton>
        </Link>
      </div>
    );
  }

  return (
    <motion.div variants={staggerContainer} initial="hidden" animate="show">
      <FormHeader title="Create your account" subtitle="Use your email address and a password to sign up." />
      <form onSubmit={handleSubmit} noValidate className="tw-space-y-4">
        <AuthAlert message={error} />
        <motion.div variants={fadeUp}>
          <AuthField
            id="signup-email"
            icon={Mail}
            name="email"
            type="email"
            label="Email address"
            placeholder="you@company.com"
            autoComplete="email"
            autoFocus
            value={form.email}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, email: event.target.value }));
              if (error) setError("");
            }}
            onBlur={() => setTouched(true)}
            error={emailError}
            required
          />
        </motion.div>
        <motion.div variants={fadeUp}>
          <AuthField
            id="signup-password"
            icon={Lock}
            name="password"
            type={showPassword ? "text" : "password"}
            label="Password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            minLength={8}
            value={form.password}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, password: event.target.value }));
              if (error) setError("");
            }}
            onBlur={() => setTouched(true)}
            error={passwordError}
            required
            right={(
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="tw-flex tw-h-8 tw-w-8 tw-items-center tw-justify-center tw-rounded-md tw-text-slate-400 hover:tw-bg-slate-100 hover:tw-text-slate-700"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            )}
          />
        </motion.div>
        <motion.div variants={fadeUp}>
          <PrimaryButton type="submit" loading={loading} loadingText="Creating account…">
            Sign up
          </PrimaryButton>
        </motion.div>
      </form>
      <p className="tw-mt-5 tw-text-center tw-text-sm tw-text-slate-500">
        Already have an account?{" "}
        <Link to="/auth/signin" className="tw-font-semibold tw-text-[#0072ff] hover:tw-text-[#005fd6] hover:tw-underline">
          Sign in
        </Link>
      </p>
    </motion.div>
  );
};

export default SignUp;
