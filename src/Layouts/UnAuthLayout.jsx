// Layout shared by the signed-out screens: sign in, sign up, email verification and password
// reset. A light card on a deep navy backdrop with one soft glow behind it.
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";

import { EASE } from "../Components/Auth/authMotion";
import { isAuthServiceReady } from "../Services/authApi";
import "./auth.css";

const FOOTER_LINKS = ["Terms", "Privacy", "Security", "Contact"];

const ServiceStatus = () => {
  const [ready, setReady] = useState(null);
  useEffect(() => {
    let live = true;
    isAuthServiceReady().then((ok) => live && setReady(ok));
    return () => { live = false; };
  }, []);
  if (ready === null) return null;
  return (
    <span role="status" className="tw-hidden tw-items-center tw-gap-2 tw-text-xs tw-font-medium tw-text-slate-400 sm:tw-inline-flex">
      <span className={`tw-h-1.5 tw-w-1.5 tw-rounded-full ${ready ? "tw-bg-emerald-400" : "tw-bg-amber-400"}`} />
      {ready ? "Sign-in service operational" : "Sign-in service unavailable"}
    </span>
  );
};

const UnAuthLayout = ({ children }) => {
  const { pathname } = useLocation();

  return (
    <div className="auth-root tw-relative tw-flex tw-min-h-screen tw-w-full tw-flex-col tw-bg-[#050b16]">
      <div className="auth-backdrop" aria-hidden="true" />

      <header className="tw-relative tw-z-10 tw-flex tw-items-center tw-justify-between tw-border-b tw-border-white/[0.07] tw-bg-white/[0.02] tw-px-4 tw-py-3 sm:tw-px-8">
        <div className="tw-flex tw-items-center tw-gap-3.5">
          <span className="tw-rounded-xl tw-bg-white tw-px-2.5 tw-py-2 tw-text-base tw-font-bold tw-leading-6 tw-tracking-tight tw-text-slate-900">
            DIY<span className="tw-text-[#0072ff]">Prefab</span>
          </span>
          <span className="tw-hidden tw-h-5 tw-w-px tw-bg-white/20 sm:tw-block" />
          <span className="tw-hidden tw-text-[11px] tw-font-semibold tw-uppercase tw-tracking-[0.2em] tw-text-slate-400 sm:tw-block">
            Admin Console
          </span>
        </div>
        <ServiceStatus />
      </header>

      <main className="tw-relative tw-flex tw-flex-1 tw-flex-col tw-items-center tw-justify-center tw-px-4 tw-py-10">
        <AnimatePresence mode="wait" initial>
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="tw-relative tw-w-full tw-max-w-[460px] tw-overflow-hidden tw-rounded-2xl tw-border-t-[3px] tw-border-[#0072ff] tw-bg-slate-50 tw-p-6 tw-shadow-[0_32px_80px_-28px_rgba(0,0,0,0.75)] sm:tw-p-8"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="tw-relative tw-flex tw-flex-col tw-items-center tw-gap-2 tw-px-6 tw-pb-7 tw-text-xs tw-text-slate-500 sm:tw-flex-row sm:tw-justify-center sm:tw-gap-7">
        <span>© {new Date().getFullYear()} DIYPrefab. All rights reserved.</span>
        <nav className="tw-flex tw-gap-5">
          {FOOTER_LINKS.map((l) => (
            <a key={l} href="#" className="tw-transition-colors hover:tw-text-sky-300">{l}</a>
          ))}
        </nav>
      </footer>
    </div>
  );
};

export default UnAuthLayout;
