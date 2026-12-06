// Light / Dark / System picker. Changing it re-themes every page in the dashboard.
import React from "react";
import { motion } from "framer-motion";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "../../Utils/theme";

const PALETTES = {
    light: { bg: "#f3f5fb", bar: "#ffffff", side: "#ffffff", card: "#ffffff", line: "#e3e8f1", ink: "#cbd5e4", accent: "#0a6cff" },
    dark: { bg: "#0a1120", bar: "#111a2d", side: "#0f1829", card: "#16213a", line: "#25324f", ink: "#34466b", accent: "#4aa3ff" },
};

const OPTIONS = [
    { id: "light", label: "Light", hint: "Bright and clean", icon: Sun },
    { id: "dark", label: "Dark", hint: "Easy on the eyes", icon: Moon },
    { id: "system", label: "System", hint: "Match your device", icon: Monitor },
];

// A tiny drawing of the dashboard in the given palette
const MiniApp = ({ p }) => (
    <div className="tw-flex tw-h-full tw-w-full tw-flex-col" style={{ background: p.bg }}>
        <div className="tw-flex tw-h-3 tw-items-center tw-gap-1 tw-px-1.5" style={{ background: p.bar, borderBottom: `1px solid ${p.line}` }}>
            <span className="tw-h-1 tw-w-1 tw-rounded-full" style={{ background: p.accent }} />
            <span className="tw-h-0.5 tw-w-5 tw-rounded" style={{ background: p.ink }} />
        </div>
        <div className="tw-flex tw-flex-1 tw-gap-1 tw-p-1">
            <div className="tw-w-[22%] tw-space-y-1 tw-rounded tw-p-1" style={{ background: p.side, border: `1px solid ${p.line}` }}>
                <span className="tw-block tw-h-1 tw-rounded" style={{ background: p.accent, opacity: 0.85 }} />
                <span className="tw-block tw-h-1 tw-rounded" style={{ background: p.ink }} />
                <span className="tw-block tw-h-1 tw-rounded" style={{ background: p.ink }} />
            </div>
            <div className="tw-flex tw-flex-1 tw-flex-col tw-gap-1">
                <div className="tw-flex-1 tw-rounded tw-p-1" style={{ background: p.card, border: `1px solid ${p.line}` }}>
                    <span className="tw-block tw-h-1 tw-w-1/2 tw-rounded" style={{ background: p.ink }} />
                    <span className="tw-mt-1 tw-block tw-h-1 tw-w-3/4 tw-rounded" style={{ background: p.line }} />
                </div>
                <div className="tw-flex tw-gap-1">
                    <span className="tw-h-3 tw-flex-1 tw-rounded" style={{ background: p.card, border: `1px solid ${p.line}` }} />
                    <span className="tw-h-3 tw-w-5 tw-rounded" style={{ background: p.accent }} />
                </div>
            </div>
        </div>
    </div>
);

const Preview = ({ id }) => {
    if (id === "system") {
        return (
            <div className="tw-relative tw-h-full tw-w-full">
                <div className="tw-absolute tw-inset-0"><MiniApp p={PALETTES.light} /></div>
                <div className="tw-absolute tw-inset-0" style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}>
                    <MiniApp p={PALETTES.dark} />
                </div>
            </div>
        );
    }
    return <MiniApp p={PALETTES[id]} />;
};

export default function ThemeSelector() {
    const { preference, resolved, setPreference } = useTheme();

    return (
        <div role="radiogroup" aria-label="Colour theme" className="tw-space-y-3">
            <div className="tw-grid tw-grid-cols-3 tw-gap-3">
                {OPTIONS.map(({ id, label, icon: Icon }) => {
                    const active = preference === id;
                    return (
                        <motion.button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setPreference(id)}
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.97 }}
                            className="tw-group tw-relative tw-rounded-2xl tw-p-1.5 tw-text-left tw-outline-none focus-visible:tw-ring-2 focus-visible:tw-ring-[var(--brand)]"
                            style={{ background: active ? "var(--brand-soft)" : "transparent" }}
                        >
                            {active && (
                                <motion.span
                                    layoutId="theme-ring"
                                    className="tw-pointer-events-none tw-absolute tw-inset-0 tw-rounded-2xl"
                                    style={{ border: "2px solid var(--brand)" }}
                                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                                />
                            )}
                            <div
                                className="tw-relative tw-aspect-[16/9] tw-w-full tw-overflow-hidden tw-rounded-xl"
                                style={{ border: "1px solid var(--line-strong)" }}
                            >
                                <Preview id={id} />
                            </div>
                            <div className="tw-flex tw-items-center tw-justify-center tw-gap-1.5 tw-pb-1 tw-pt-2.5 tw-text-[13px] tw-font-semibold" style={{ color: active ? "var(--brand)" : "var(--text)" }}>
                                <Icon size={14} />
                                {label}
                            </div>
                            {active && (
                                <motion.span
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ type: "spring", stiffness: 500, damping: 22 }}
                                    className="tw-absolute tw-right-3 tw-top-3 tw-flex tw-h-5 tw-w-5 tw-items-center tw-justify-center tw-rounded-full"
                                    style={{ background: "var(--brand)", boxShadow: "0 2px 8px rgba(0,0,0,.25)" }}
                                >
                                    <Check size={12} strokeWidth={3.5} color="#fff" />
                                </motion.span>
                            )}
                        </motion.button>
                    );
                })}
            </div>
            <p className="dx-text-3 tw-text-xs">
                {preference === "system"
                    ? `Following your device — currently ${resolved}.`
                    : `${preference === "dark" ? "Dark" : "Light"} theme is applied across the whole dashboard.`}
            </p>
        </div>
    );
}
