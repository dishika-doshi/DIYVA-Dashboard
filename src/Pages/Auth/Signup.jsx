// Sign-up, step 1: ask for the email address. The Auth Service verifies it before a password is
// chosen (step 3), and answers the same way whether or not the address already has an account.
import { useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import { requestRegistration } from "../../Services/authApi";
import { AuthAlert, AuthField, FormHeader, PrimaryButton, SignupStepper } from "../../Components/Auth/AuthUI";
import GoogleButton from "../../Components/Auth/GoogleButton";
import { fadeUp, staggerContainer } from "../../Components/Auth/authMotion";
import { EMAIL_RE, SIGNUP_EMAIL_KEY } from "../../Components/Auth/authRules";

const SignUp = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => sessionStorage.getItem(SIGNUP_EMAIL_KEY) || "");
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const valid = EMAIL_RE.test(email.trim());

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched(true);
    setError("");
    if (!valid) return;
    setLoading(true);
    try {
      await requestRegistration(email);
      sessionStorage.setItem(SIGNUP_EMAIL_KEY, email.trim());
      navigate("/verify-email");
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <motion.div variants={staggerContainer} initial="hidden" animate="show">
      <SignupStepper current={1} />
      <FormHeader title="Create your account" subtitle="Start with your work email. You'll choose a password after verifying it." />
      <form onSubmit={handleSubmit} noValidate className="tw-space-y-5">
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
            maxLength={320}
            value={email}
            onChange={(event) => { setEmail(event.target.value); setError(""); }}
            error={touched && !valid ? "Enter a valid email address." : ""}
            required
          />
        </motion.div>
        <motion.div variants={fadeUp}>
          <PrimaryButton type="submit" icon={ArrowRight} loading={loading} loadingText="Sending verification…">
            Sign up
          </PrimaryButton>
        </motion.div>
        <GoogleButton onError={setError}>Sign up with Google</GoogleButton>
      </form>
      <p className="au-below">
        Already have an account?{" "}
        <Link to="/auth/signin" className="au-link">Sign in</Link>
      </p>
    </motion.div>
  );
};

export default SignUp;
