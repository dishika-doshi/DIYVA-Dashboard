// Layout shared by the signed-out screens: sign in, sign up, email verification and password reset.
// The form sits on the logo's cream; beside it (above it on phones) a living wall of blocks forms the lettering.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useLocation } from "react-router-dom";

import BlockWall from "../Components/Auth/BlockWall";
import { EASE } from "../Components/Auth/authMotion";
import { isAuthServiceReady } from "../Services/authApi";
import wordmarkDark from "../assets/brand/wordmark-dark.png";
import wordmarkLight from "../assets/brand/wordmark-light.png";
import "./auth.css";

const FOOTER_LINKS = ["Terms", "Privacy", "Security", "Contact"];
const SIGN_UP = { lines: ["Three steps.", "You're in."], text: "Verify your email, choose a password and start building." };
const RECOVER = { lines: ["Locked out?", "Not for long."], text: "Choose a new password and you're back in." };
const COPY = {
  "/auth/signup": SIGN_UP,
  "/verify-email": SIGN_UP,
  "/auth/forgot-password": RECOVER,
  "/reset-password": RECOVER,
};
const SIGN_IN = { lines: ["Made in parts.", "Built as one."], text: "Your projects, drawings and team, all in one place." };

const ServiceStatus = () => {
  const [ready, setReady] = useState(null);
  useEffect(() => {
    let live = true;
    isAuthServiceReady().then((ok) => live && setReady(ok));
    return () => { live = false; };
  }, []);
  if (ready === null) return null;
  return (
    <span role="status" className={`au-service${ready ? "" : " is-down"}`}>
      <i />{ready ? "Sign-in service operational" : "Sign-in service unavailable"}
    </span>
  );
};

const UnAuthLayout = ({ children }) => {
  const { pathname } = useLocation();
  const focus = useRef(null);
  const copy = COPY[pathname.replace(/\/$/, "")] || SIGN_IN;

  return (
    <MotionConfig reducedMotion="user">
      <div className="auth-root">
        <aside className="au-stage">
          <BlockWall className="au-wall" focusRef={focus} scene={pathname} />
          <span ref={focus} className="au-focus" />
          <AnimatePresence mode="wait">
            <motion.div key={pathname} className="au-stage-copy" initial="hidden" animate="show" exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ staggerChildren: 0.12, delayChildren: 0.35 }}>
              <p className="au-headline">
                {copy.lines.map((line) => (
                  <span key={line}><motion.span variants={{ hidden: { y: "110%" }, show: { y: 0, transition: { duration: 0.9, ease: EASE } } }}>{line}</motion.span></span>
                ))}
              </p>
              <motion.p className="au-stage-text" variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } } }}>{copy.text}</motion.p>
            </motion.div>
          </AnimatePresence>
        </aside>

        <div className="au-side">
          <header className="au-top">
            <motion.span className="au-logo" initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, ease: EASE }}>
              <img className="on-cream" src={wordmarkDark} alt="DIY Prefab" />
              <img className="on-teal" src={wordmarkLight} alt="DIY Prefab" />
            </motion.span>
            <ServiceStatus />
          </header>

          <main className="au-main">
            <AnimatePresence mode="wait" initial>
              <motion.div
                key={pathname} className="au-form"
                initial={{ opacity: 0, x: 34 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24, transition: { duration: 0.2 } }}
                transition={{ duration: 0.55, ease: EASE }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>

          <footer className="au-foot">
            <span>© {new Date().getFullYear()} DIYPrefab. All rights reserved.</span>
            <nav aria-label="Legal">{FOOTER_LINKS.map((l) => <a key={l} href="#">{l}</a>)}</nav>
          </footer>
        </div>
      </div>
    </MotionConfig>
  );
};

export default UnAuthLayout;
