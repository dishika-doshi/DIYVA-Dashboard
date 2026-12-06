// Sign-in screen. Same API contract as before (POST /auth/login, Google
// implicit flow) — only the presentation has been rebuilt.
import { useGoogleLogin } from "@react-oauth/google";
import React, { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

import { backendUrl } from "../../Utils/constant";
import { loginWithAuthService, savePendingSession } from "../../Services/authApi";
import {
  AuthAlert,
  AuthCheckbox,
  AuthField,
  FormHeader,
  GoogleButton,
  OrDivider,
  PrimaryButton,
} from "../../Components/Auth/AuthUI";
import { fadeUp, staggerContainer } from "../../Components/Auth/authMotion";

const REMEMBER_KEY = "rememberedEmail";

const readRememberedEmail = () => {
  try {
    return localStorage.getItem(REMEMBER_KEY) || "";
  } catch {
    return "";
  }
};

const Signin = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState(() => ({ email: readRememberedEmail(), password: "" }));
  const [rememberMe, setRememberMe] = useState(() => !!readRememberedEmail());
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [shaking, setShaking] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  };

  const fail = (message) => {
    setError(message);
    setShaking(true);
    setTimeout(() => setShaking(false), 500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await callSignIn({ email: formData.email, password: formData.password });
  };

  const callSignIn = async (payload) => {
    setError("");
    setLoading(true);

    try {
      let data;

      if (payload.is_google_login) {
        // Keep the existing Google sign-in route on the legacy backend.
        // The new Auth Service Swagger contract shown so far confirms
        // email/password login only, not Google login.
        const response = await fetch(`${backendUrl}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        data = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            data?.message || data?.detail || "Google sign-in failed."
          );
        }
      } else {
        // Email/password login uses the new Auth Service with CSRF handling.
        data = await loginWithAuthService({
          email: payload.email,
          password: payload.password,
          remember_me: rememberMe,
        });
      }

      // Two-step verification isn't available in the app yet.
      if (data?.status === "mfa_required") {
        throw new Error("This account requires two-step verification, which isn't available here yet.");
      }

      if (!data?.access_token) {
        throw new Error("Authentication succeeded without an access token.");
      }

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_KEY, formData.email);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
        }
      } catch {
        // Ignore browser storage restrictions for the Remember me feature.
      }

      if (payload.is_google_login) {
        // Legacy Google sign-in: unchanged — straight into the app.
        localStorage.setItem("token", data.access_token);
        toast.success("Login Successful");
        navigate(0);
        return;
      }

      // Signed in -> Account access -> Workspace memberships (see PostLogin.jsx).
      // The token is parked in sessionStorage until a workspace is opened.
      savePendingSession({ access_token: data.access_token, access: data.access });
      navigate("/auth/continue");
    } catch (err) {
      let message = err?.message || "Something went wrong. Please try again.";
      if (!payload.is_google_login) {
        if (err?.status === 401) {
          // Incorrect details: stay here, keep the email, clear the password.
          message = "Incorrect email or password.";
          setFormData((prev) => ({ ...prev, password: "" }));
        } else if (!err?.status && err?.name !== "TimeoutError" && !/two-step/.test(message)) {
          message = "We couldn't reach the server. Check your connection and try again.";
        }
      }
      fail(message);
      console.error("Login error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        });
        const userInfo = await res.json();
        await callSignIn({
          email: userInfo.email,
          is_google_login: true,
          google_code: tokenResponse.access_token,
        });
      } catch (err) {
        console.error("Failed to fetch user info:", err);
        fail("Google sign-in failed. Please try again.");
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: (err) => {
      console.log("Google login failed:", err);
      setGoogleLoading(false);
      fail("Google sign-in was cancelled or failed.");
    },
    flow: "implicit",
  });

  const busy = loading || googleLoading;

  return (
    <motion.div variants={staggerContainer} initial="hidden" animate="show">
      <FormHeader title="Welcome back" subtitle="Sign in to your DIYPrefab admin console." />

      <form onSubmit={handleSubmit} className={`tw-space-y-4 ${shaking ? "auth-shake" : ""}`}>
        <AuthAlert message={error} />

        <motion.div variants={fadeUp}>
          <AuthField
            id="email"
            icon={Mail}
            name="email"
            type="email"
            label="Email address"
            placeholder="you@company.com"
            autoComplete="email"
            value={formData.email}
            onChange={handleInputChange}
            required
          />
        </motion.div>

        <motion.div variants={fadeUp}>
          <AuthField
            id="password"
            icon={Lock}
            name="password"
            type={showPassword ? "text" : "password"}
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={formData.password}
            onChange={handleInputChange}
            required
            right={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="tw-flex tw-h-8 tw-w-8 tw-items-center tw-justify-center tw-rounded-md tw-text-slate-400 hover:tw-bg-slate-100 hover:tw-text-slate-700"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            }
          />
        </motion.div>

        <motion.div variants={fadeUp}>
          <div className="tw-flex tw-items-center tw-justify-between tw-gap-3">
            <AuthCheckbox id="remember-me" checked={rememberMe} onChange={() => setRememberMe((v) => !v)}>
              Remember me
            </AuthCheckbox>
            <Link
              to="/auth/forgot-password"
              className="tw-text-[13px] tw-font-semibold tw-text-[#0072ff] hover:tw-text-[#005fd6] hover:tw-underline"
            >
              Forgot password?
            </Link>
          </div>
        </motion.div>

        <motion.div variants={fadeUp}>
          <PrimaryButton type="submit" loading={loading} loadingText="Signing in…" disabled={googleLoading}>
            Sign in
          </PrimaryButton>
        </motion.div>

        <motion.div variants={fadeUp}>
          <OrDivider>or</OrDivider>
        </motion.div>

        <motion.div variants={fadeUp}>
          <GoogleButton
            onClick={() => {
              setGoogleLoading(true);
              handleGoogleAuth();
            }}
            disabled={busy}
          >
            Continue with Google
          </GoogleButton>
        </motion.div>
      </form>

      <motion.p variants={fadeUp} className="tw-mt-5 tw-text-center tw-text-sm tw-text-slate-500">
        Don&apos;t have an account?{" "}
        <Link to="/auth/signup" className="tw-font-semibold tw-text-[#0072ff] hover:tw-text-[#005fd6] hover:tw-underline">
          Sign up
        </Link>
      </motion.p>
    </motion.div>
  );
};

export default Signin;