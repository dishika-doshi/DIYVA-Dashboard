// Sign in with the Auth Service, then continue to organization access (/auth/continue).
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Lock, Mail } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { login } from "../../Services/authApi";
import { readInvitation, startSession } from "../../Services/authSession";
import { AuthAlert, AuthCheckbox, AuthField, FormHeader, PasswordToggle, PrimaryButton } from "../../Components/Auth/AuthUI";
import GoogleButton from "../../Components/Auth/GoogleButton";
import { fadeUp, staggerContainer } from "../../Components/Auth/authMotion";
import { SIGNUP_EMAIL_KEY } from "../../Components/Auth/authRules";

const REMEMBER_KEY = "rememberedEmail";
const NOTICES = {
  "account-ready": "Account ready. Sign in to continue.",
  "password-changed": "Password changed. Sign in with your new password.",
};

const Signin = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(() => sessionStorage.getItem(SIGNUP_EMAIL_KEY) || localStorage.getItem(REMEMBER_KEY) || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem(REMEMBER_KEY)));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shaking, setShaking] = useState(false);

  const notice = NOTICES[params.get("notice")] || (readInvitation() ? "Sign in with the invited email address to accept your invitation." : "");

  const fail = (message) => {
    setError(message);
    setShaking(true);
    setTimeout(() => setShaking(false), 500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return fail("Enter your email address and password.");
    setError("");
    setLoading(true);
    try {
      const session = await login({ email, password, rememberMe });
      if (session?.status === "mfa_required") {
        return fail("This account needs two-step verification, which isn't available here yet.");
      }
      if (!session?.access_token) return fail("Sign-in didn't complete. Please try again.");

      if (rememberMe) localStorage.setItem(REMEMBER_KEY, email.trim());
      else localStorage.removeItem(REMEMBER_KEY);
      sessionStorage.removeItem(SIGNUP_EMAIL_KEY);
      startSession(session);
      navigate("/auth/continue", { replace: true });
    } catch (err) {
      if (err.status === 401) {
        setPassword("");
        fail("Incorrect email or password.");
      } else fail(err.message);
    } finally {
      setLoading(false);
    }
    return undefined;
  };

  return (
    <motion.div variants={staggerContainer} initial="hidden" animate="show">
      <FormHeader title="Welcome back" subtitle="Sign in to your DIYPrefab account." />

      <form onSubmit={handleSubmit} noValidate className={`tw-space-y-5 ${shaking ? "auth-shake" : ""}`}>
        <AuthAlert tone="success" icon={CheckCircle2} message={error ? "" : notice} />
        <AuthAlert message={error} />

        <motion.div variants={fadeUp}>
          <AuthField
            id="email" icon={Mail} name="email" type="email" label="Email address" placeholder="you@company.com"
            autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} required
          />
        </motion.div>
        <motion.div variants={fadeUp}>
          <AuthField
            id="password" icon={Lock} name="password" type={showPassword ? "text" : "password"} label="Password" placeholder="Enter your password"
            autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} required
            right={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
          />
        </motion.div>
        <motion.div variants={fadeUp} className="au-row">
          <AuthCheckbox id="remember-me" checked={rememberMe} onChange={() => setRememberMe((v) => !v)}>Remember me</AuthCheckbox>
          <Link to="/auth/forgot-password" className="au-link">Forgot password?</Link>
        </motion.div>
        <motion.div variants={fadeUp}>
          <PrimaryButton type="submit" icon={ArrowRight} loading={loading} loadingText="Signing in…">Sign in</PrimaryButton>
        </motion.div>
        <GoogleButton rememberMe={rememberMe} onError={(message) => (message ? fail(message) : setError(""))}>Sign in with Google</GoogleButton>
      </form>

      <p className="au-below">
        Don&apos;t have an account?{" "}
        <Link to="/auth/signup" className="au-link">Sign up</Link>
      </p>
    </motion.div>
  );
};

export default Signin;
