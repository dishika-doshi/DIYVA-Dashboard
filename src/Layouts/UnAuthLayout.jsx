// Layout shared by every logged-out screen: sign in, sign up, forgot / reset
// password and email verification. A centered light card on a calm, dark
// blueprint-style backdrop. Fully responsive (card goes edge-to-edge friendly
// on phones).
import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";

import { EASE } from "../Components/Auth/authMotion";
import "./auth.css";

const FOOTER_LINKS = ["Terms", "Privacy", "Security", "Contact"];

/* Logo for the top-left nav bar. The PNG has its own light background, so it sits in a small rounded chip. */
const LOGO_SOURCES = ["/diyprefab-logo.png", "https://diyprefab.com/images/logo.png"];
const NavLogo = () => {
  const [idx, setIdx] = useState(0);
  return (
    <div className="tw-flex tw-items-center tw-gap-3">
      <div className="tw-flex tw-h-10 tw-items-center tw-overflow-hidden tw-rounded-lg tw-bg-white tw-px-2 sm:tw-h-11">
        {idx < LOGO_SOURCES.length ? (
          <img
            src={LOGO_SOURCES[idx]}
            alt="DIYPrefab"
            className="tw-h-8 tw-w-auto sm:tw-h-9"
            onError={() => setIdx((i) => i + 1)}
          />
        ) : (
          <span className="tw-text-base tw-font-extrabold tw-tracking-tight tw-text-slate-900">
            DIY<span className="tw-text-[#0072ff]">Prefab</span>
          </span>
        )}
      </div>
      <span className="tw-hidden tw-h-5 tw-w-px tw-bg-white/20 sm:tw-block" />
      <span className="tw-hidden tw-text-[11px] tw-font-bold tw-uppercase tw-tracking-[0.2em] tw-text-slate-400 sm:tw-block">
        Admin Console
      </span>
    </div>
  );
};

/* Drifting particles: [left %, size px, duration s, delay s] */
const PARTICLES = [
  [6, 3, 22, 0], [14, 2, 28, 6], [22, 4, 25, 12], [31, 2, 30, 3], [40, 3, 24, 9], [48, 2, 27, 15],
  [57, 4, 23, 2], [65, 2, 29, 8], [73, 3, 26, 13], [81, 2, 31, 5], [89, 4, 24, 10], [95, 2, 28, 17],
];

/* Faint steel portal frame, drawn once and left quietly in the background */
const FRAME = [
  "M60 330 H700",
  "M130 330 V190 L380 70 L630 190 V330",
  "M130 190 L380 190 L630 190",
  "M255 130 V190 M505 130 V190",
  "M130 330 L380 190 L630 330",
];

const Backdrop = () => (
  <div className="tw-pointer-events-none tw-absolute tw-inset-0 tw-overflow-hidden" aria-hidden="true">
    <div className="tw-absolute tw-inset-0 tw-bg-[radial-gradient(ellipse_at_50%_0%,#0f1d36_0%,#0a1322_50%,#070d19_100%)]" />
    <div className="auth-grid-fine tw-absolute tw-inset-0" />
    <div className="auth-scan tw-absolute tw-inset-x-0" />
    {PARTICLES.map(([left, size, dur, delay], i) => (
      <span
        key={i}
        className="auth-particle"
        style={{ left: `${left}%`, width: size, height: size, animationDuration: `${dur}s`, animationDelay: `-${delay}s` }}
      />
    ))}
    <div className="auth-orb auth-orb-a -tw-left-32 -tw-top-32 tw-h-[420px] tw-w-[420px] tw-bg-[#0072ff]/10" />
    <div className="auth-orb auth-orb-b -tw-bottom-40 -tw-right-24 tw-h-[420px] tw-w-[420px] tw-bg-[#38bdf8]/[0.06]" />
    <svg
      viewBox="0 0 760 360"
      fill="none"
      className="tw-absolute tw-bottom-0 tw-left-1/2 tw-w-[min(980px,130vw)] -tw-translate-x-1/2 tw-opacity-60"
    >
      {FRAME.map((d, i) => (
        <motion.path
          key={i}
          d={d}
          stroke="rgba(148,197,255,0.22)"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.6, delay: 0.3 + i * 0.2, ease: EASE }}
        />
      ))}
      <path d="M130 330 V190 L380 70 L630 190 V330" stroke="#7dd3fc" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="auth-flow" />
      {[[130, 190], [380, 70], [630, 190], [130, 330], [630, 330]].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="5" fill="#38bdf8" className="auth-node-ring" style={{ animationDelay: `${i * 0.6}s` }} />
          <circle cx={cx} cy={cy} r="3.5" fill="#0a1322" stroke="rgba(125,211,252,0.55)" strokeWidth="1.5" />
        </g>
      ))}
    </svg>
  </div>
);

const UnAuthLayout = ({ children }) => {
  const { pathname } = useLocation();
  const wide = pathname === "/auth/signup";

  return (
    <div className="auth-root tw-relative tw-flex tw-min-h-screen tw-w-full tw-flex-col tw-bg-[#070d19]">
      <Backdrop />

      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="tw-relative tw-z-10 tw-flex tw-items-center tw-justify-between tw-border-b tw-border-white/[0.06] tw-bg-white/[0.02] tw-px-4 tw-py-3 tw-backdrop-blur-sm sm:tw-px-8"
      >
        <NavLogo />
        <span className="tw-hidden tw-items-center tw-gap-2 tw-text-xs tw-font-medium tw-text-slate-400 sm:tw-inline-flex">
          <span className="tw-h-1.5 tw-w-1.5 tw-animate-pulse tw-rounded-full tw-bg-emerald-400" />
          All systems operational
        </span>
      </motion.header>

      <main className="tw-relative tw-flex tw-flex-1 tw-flex-col tw-items-center tw-justify-center tw-px-4 tw-py-6">
        <AnimatePresence mode="wait" initial>
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.99 }}
            transition={{ duration: 0.5, ease: EASE }}
            className={`tw-relative tw-flex tw-w-full tw-flex-col tw-overflow-hidden tw-rounded-2xl tw-border tw-border-white/10 tw-bg-slate-50 tw-p-5 tw-shadow-[0_24px_60px_-24px_rgba(0,0,0,0.6)] sm:tw-p-7 ${
              wide ? "tw-max-w-[460px]" : "tw-max-w-[420px]"
            }`}
          >
            <div className="auth-gradient-line tw-absolute tw-inset-x-0 tw-top-0 tw-h-[3px]" />
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="tw-relative tw-flex tw-flex-col tw-items-center tw-gap-2 tw-px-6 tw-pb-6 tw-text-xs tw-text-slate-500 sm:tw-flex-row sm:tw-justify-center sm:tw-gap-6">
        <span>© {new Date().getFullYear()} DIYPrefab. All rights reserved.</span>
        <nav className="tw-flex tw-gap-5">
          {FOOTER_LINKS.map((l) => (
            <a key={l} href="#" className="tw-transition-colors hover:tw-text-sky-300">
              {l}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
};

export default UnAuthLayout;
