// "Sign in with Google" / "Sign up with Google", used under the forms of both pages.
//
// Google's window gives a one-time code. The Auth Service swaps it for the person's verified email address and
// answers like a normal sign-in, creating the account if there is none. That route doesn't exist yet, so
// VITE_GOOGLE_SIGN_IN stays off and a click only explains this (DEPLOYMENT.md, section 2).
import { useState } from "react";
import { GoogleOAuthProvider, useGoogleLogin } from "@react-oauth/google";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { env } from "../../Config/env";
import { loginWithGoogle } from "../../Services/authApi";
import { startSession } from "../../Services/authSession";
import { google_client_id } from "../../Utils/constant";
import { fadeUp } from "./authMotion";
import { SIGNUP_EMAIL_KEY } from "./authRules";

const UNAVAILABLE = "Google isn't available here yet. Please use your email address for now.";
// The person closed Google's window: nothing went wrong, so nothing is shown.
const CLOSED = ["popup_closed", "access_denied"];

const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const Button = ({ children, loading = false, ...props }) => (
  <motion.button type="button" whileTap={loading ? undefined : { scale: 0.98 }} disabled={loading} className="au-btn au-btn--ghost au-btn--google" {...props}>
    {loading ? <><Loader2 size={18} className="tw-animate-spin" />Waiting for Google…</> : <><GoogleMark />{children}</>}
  </motion.button>
);

function LiveButton({ children, rememberMe, onError }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const fail = (message) => { setLoading(false); onError(message); };

  const open = useGoogleLogin({
    flow: "auth-code",
    onSuccess: async ({ code }) => {
      try {
        const session = await loginWithGoogle({ code, rememberMe });
        if (session?.status === "mfa_required") return fail("This account needs two-step verification, which isn't available here yet.");
        if (!session?.access_token) return fail("Google sign-in didn't complete. Please try again.");
        sessionStorage.removeItem(SIGNUP_EMAIL_KEY);
        startSession(session);
        return navigate("/auth/continue", { replace: true });
      } catch (error) {
        return fail(error.status === 404 ? UNAVAILABLE : error.message);
      }
    },
    onError: ({ error } = {}) => fail(CLOSED.includes(error) ? "" : "Google sign-in didn't complete. Please try again."),
    onNonOAuthError: ({ type } = {}) => fail(CLOSED.includes(type) ? "" : "Google's window couldn't open. Allow pop-ups for this site and try again."),
  });

  const start = () => {
    onError("");
    // Google's script loads with the page; an ad blocker or a lost connection can keep it away.
    if (!window.google?.accounts?.oauth2) return onError("We couldn't reach Google. Check your connection or ad blocker and try again.");
    setLoading(true);
    return open();
  };
  return <Button loading={loading} onClick={start}>{children}</Button>;
}

/** onError(message) shows the message in the page's own banner; "" clears it. */
export default function GoogleButton({ children, rememberMe = false, onError }) {
  return (
    <motion.div variants={fadeUp}>
      <p className="au-or"><span>or</span></p>
      {env.googleSignIn ? (
        <GoogleOAuthProvider clientId={google_client_id}>
          <LiveButton rememberMe={rememberMe} onError={onError}>{children}</LiveButton>
        </GoogleOAuthProvider>
      ) : (
        <Button onClick={() => onError(UNAVAILABLE)}>{children}</Button>
      )}
    </motion.div>
  );
}
