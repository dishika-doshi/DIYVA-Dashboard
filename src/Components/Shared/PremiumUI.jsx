// Small motion / depth building blocks shared by the redesigned dashboard pages.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useMotionValue, useSpring, useTransform } from "framer-motion";

/** Drifting colour glows. Place inside a `position: relative` parent. */
export const Aurora = ({ className = "" }) => (
    <div aria-hidden="true" className={`dx-aurora ${className}`}>
        <i />
        <i />
        <i />
    </div>
);

/** Card with a spotlight that follows the cursor. `live` shows an orbiting light beam on its border. */
export const SpotCard = React.forwardRef(function SpotCard({ live = false, className = "", children, ...rest }, fwd) {
    const local = useRef(null);
    const move = (e) => {
        const el = local.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    return (
        <motion.div
            ref={(node) => {
                local.current = node;
                if (typeof fwd === "function") fwd(node);
                else if (fwd) fwd.current = node;
            }}
            onMouseMove={move}
            data-live={live}
            className={`dx-card dx-spot dx-beam ${className}`}
            {...rest}
        >
            {children}
        </motion.div>
    );
});

/** Animated number (eases to the new value). */
export function CountUp({ value, suffix = "", className = "", replayKey }) {
    const [shown, setShown] = useState(Math.round(value) || 0);
    const prev = useRef(Math.round(value) || 0);
    useEffect(() => {
        // A replayKey restarts the count from zero each time it changes (used when a card scrolls back into view).
        const from = replayKey === undefined ? prev.current : 0;
        const controls = animate(from, Math.round(value) || 0, {
            duration: 0.8,
            ease: "easeOut",
            onUpdate: (v) => setShown(Math.round(v)),
        });
        prev.current = Math.round(value) || 0;
        return () => controls.stop();
    }, [value, replayKey]);
    return (
        <span className={className}>
            {shown}
            {suffix}
        </span>
    );
}

/** Subtle 3D tilt that follows the cursor. */
export function Tilt({ children, max = 12, className = "", style }) {
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [max, -max]), { stiffness: 220, damping: 18 });
    const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-max, max]), { stiffness: 220, damping: 18 });
    return (
        <motion.div
            onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                x.set((e.clientX - r.left) / r.width - 0.5);
                y.set((e.clientY - r.top) / r.height - 0.5);
            }}
            onMouseLeave={() => {
                x.set(0);
                y.set(0);
            }}
            style={{ rotateX, rotateY, transformPerspective: 700, ...style }}
            className={className}
        >
            {children}
        </motion.div>
    );
}

/** Check mark that draws itself. */
export function DrawCheck({ size = 14, stroke = 3, className = "" }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
            <motion.path
                d="M5 12.5l4.5 4.5L19 7.5"
                stroke="currentColor"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, ease: "easeOut", delay: 0.1 }}
            />
        </svg>
    );
}

/** One-shot radial burst of dots (celebration when a run completes). */
export function Burst({ active }) {
    const dots = useMemo(
        () =>
            Array.from({ length: 16 }, (_, i) => {
                const a = (i / 16) * Math.PI * 2;
                const d = 46 + (i % 3) * 14;
                return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 3 + (i % 3), c: i % 2 ? "var(--ok)" : "var(--brand)" };
            }),
        []
    );
    if (!active) return null;
    return (
        <span aria-hidden="true" className="tw-pointer-events-none tw-absolute tw-left-1/2 tw-top-1/2">
            {dots.map((d, i) => (
                <motion.span
                    key={i}
                    className="tw-absolute tw-rounded-full"
                    style={{ width: d.s, height: d.s, background: d.c, marginLeft: -d.s / 2, marginTop: -d.s / 2 }}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                    animate={{ x: d.x, y: d.y, opacity: 0, scale: 0.4 }}
                    transition={{ duration: 0.9, ease: "easeOut", delay: 0.05 }}
                />
            ))}
        </span>
    );
}

/** Steel portal frame that draws itself; a light runs along it (faster while `live`). */
export function Blueprint({ live = false, className = "" }) {
    const frame = "M14 120 H206 M34 120 V70 L110 22 L186 70 V120 M34 70 H186 M72 46 V70 M148 46 V70 M34 120 L110 70 L186 120";
    return (
        <svg viewBox="0 0 220 134" fill="none" aria-hidden="true" className={className}>
            <motion.path
                d={frame}
                stroke="var(--brand)"
                strokeOpacity="0.3"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.8, ease: "easeInOut" }}
            />
            <path
                d="M34 120 V70 L110 22 L186 70 V120"
                stroke="var(--brand)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="dx-dash-flow"
                style={{ animationDuration: live ? "2.2s" : "7s" }}
            />
            {[[34, 70], [110, 22], [186, 70]].map(([cx, cy]) => (
                <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.2" fill="var(--surface)" stroke="var(--brand)" strokeWidth="1.5" />
            ))}
        </svg>
    );
}
