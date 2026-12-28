// Shell for the signed-in screens shown before an organization is open.
import { AnimatePresence, motion } from "framer-motion";
import { LogOut } from "lucide-react";

import { OrgAvatar } from "../Components/Onboarding/OnboardingUI";
import wordmarkDark from "../assets/brand/wordmark-dark.png";
import wordmarkLight from "../assets/brand/wordmark-light.png";
import "../Styles/theme.css";
import "../Styles/onboarding.css";

export default function OnboardingLayout({ user, onSignOut, viewKey, children }) {
  return (
    <div className="ob-root">
      <header className="ob-top">
        <span className="ob-brand">
          <img className="logo-light-theme" src={wordmarkDark} alt="DIY Prefab" />
          <img className="logo-dark-theme" src={wordmarkLight} alt="" aria-hidden="true" />
        </span>
        <div className="ob-user">
          {user && (
            <>
              <OrgAvatar name={user.display_name || user.display_email} size={34} brand />
              <div>
                <b>{user.display_name || "Your account"}</b>
                <small>{user.display_email}</small>
              </div>
            </>
          )}
          <button type="button" className="ob-signout" onClick={onSignOut} aria-label="Sign out" title="Sign out">
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={viewKey} className="ob-main"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.main>
      </AnimatePresence>
    </div>
  );
}
