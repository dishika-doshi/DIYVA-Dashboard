import { ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { EASE, RisingText } from "../Admin/Motion";

/**
 * The slim page heading of every screen in both dashboards (styles: `.page-bar` in shell.css).
 * Inside a `.fit-page` it stays put while the `.fit-scroll` part, or a table, scrolls under it.
 */
export default function PageBar({ icon: Icon, title, text, onBack, children }) {
  return (
    <motion.header initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: EASE }} className="page-bar">
      {onBack && <button type="button" className="page-bar-back" onClick={onBack} aria-label="Go back"><ArrowLeft size={18} /></button>}
      {Icon && <motion.span className="page-bar-icon" initial={{ scale: 0, rotate: -50 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 230, damping: 15, delay: 0.1 }}><Icon size={23} /></motion.span>}
      <div className="page-bar-text">
        <h1 aria-label={title} title={title}><RisingText key={title} text={title} delay={0.08} /></h1>
        {text && <p>{text}</p>}
      </div>
      {children && <div className="page-bar-actions">{children}</div>}
    </motion.header>
  );
}
