import { Compass } from "lucide-react";

/** North-up compass (Static Maps images are always north-up). */
export function CompassRose() {
  return (
    <svg className="wx-ov-compass" viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="25" fill="rgba(16,22,20,.78)" />
      <line x1="26" y1="14" x2="26" y2="26" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
      <line x1="26" y1="26" x2="26" y2="38" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <text x="26" y="10" textAnchor="middle" fill="#ef4444" fontSize="9" fontWeight="700">N</text>
      <text x="26" y="48" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">S</text>
      <text x="7" y="29.5" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">W</text>
      <text x="45" y="29.5" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">E</text>
    </svg>
  );
}

/** "Direction 90° · E" pill. */
export function DirectionBadge({ wind, windLabel }) {
  if (wind === null || wind === undefined) return null;
  return (
    <span className="wx-ov-badge">
      <Compass size={14} /> Direction {Math.round(wind)}&deg;{windLabel ? ` \u00B7 ${windLabel}` : ""}
    </span>
  );
}

/** S (start) and E (end) pins joined by a line. `pos` is { start: {x, y}, end: {x, y} } in percent. */
export function CorridorMarkers({ pos }) {
  if (!pos) return null;
  return (
    <>
      <svg className="wx-ov-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <line x1={pos.start.x} y1={pos.start.y} x2={pos.end.x} y2={pos.end.y} stroke="#fff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="wx-ov-pin wx-ov-pin--s" style={{ left: `${pos.start.x}%`, top: `${pos.start.y}%` }}>S</span>
      <span className="wx-ov-pin wx-ov-pin--e" style={{ left: `${pos.end.x}%`, top: `${pos.end.y}%` }}>E</span>
    </>
  );
}
