// The wind load cases drawn on the building frame, to scale, from the coordinates and loads in the wind result.
// The drawing itself comes from Utils/windCases.js, which the PDF uses too.
import { useMemo, useState } from "react";
import { caseLabel, drawWindCase, readWindCases, surfaceTable } from "../../Utils/windCases";

const ANCHOR = { start: "start", middle: "middle", end: "end" };
const points = (list) => list.map((p) => `${p.x},${p.y}`).join(" ");

function Shape({ shape: s }) {
  const tone = `wl-${s.tone}`;
  if (s.type === "line") return <line className={tone} x1={s.from.x} y1={s.from.y} x2={s.to.x} y2={s.to.y} />;
  if (s.type === "dot") return <circle className={tone} cx={s.at.x} cy={s.at.y} r={s.radius} />;
  if (s.type === "area") return s.closed ? <polygon className={tone} points={points(s.points)} /> : <polyline className={tone} points={points(s.points)} />;
  return <text className={`wl-${s.style}`} x={s.at.x} y={s.at.y} textAnchor={ANCHOR[s.anchor]}>{s.text}</text>;
}

export default function WindCaseDiagram({ block }) {
  const data = useMemo(() => readWindCases(block), [block]);
  const [picked, setPicked] = useState(0);
  const item = data?.cases[Math.min(picked, data.cases.length - 1)];
  const drawing = useMemo(() => (data?.nodes ? drawWindCase(item, data.nodes, data.cases) : null), [data, item]);
  if (!data) return null;
  const { head, rows } = surfaceTable(item);
  return (
    <figure className="wl">
      <h5>Wind load on the frame</h5>
      <div className="wx-tabs" role="group" aria-label="Load case">
        {data.cases.map((c, i) => (
          <button key={c.key} type="button" aria-pressed={c === item} className={c === item ? "is-on" : ""} onClick={() => setPicked(i)}>{caseLabel(c)}</button>
        ))}
      </div>
      {drawing ? (
        <>
          <div className="wl-scroll" tabIndex={0} role="group" aria-label="Load case drawing">
            <svg className="wl-svg" viewBox={`0 0 ${drawing.width} ${drawing.height}`} role="img" aria-label={`${item.title || caseLabel(item)}. The figures are in the table below.`}>
              {drawing.shapes.map((s, i) => <Shape key={i} shape={s} />)}
            </svg>
          </div>
          <figcaption>
            <span className="wl-key wl-in"><i />Pressure, toward the surface</span>
            <span className="wl-key wl-out"><i />Suction, away from the surface</span>
            <span>Longer arrows mean larger loads. Corners are (x, y) in metres.</span>
          </figcaption>
        </>
      ) : <p className="wx-note">This case has no loads on the frame outline, so only its figures are shown.</p>}
      <div className="wx-table-wrap">
        <table className="wx-table wl-table">
          <caption>{item.title || caseLabel(item)}</caption>
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="wx-foot">Left and right are sides of the frame, not compass directions, so these cases are the same for every terrain direction above.</p>
    </figure>
  );
}
