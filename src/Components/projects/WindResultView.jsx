import { isValidElement } from "react";

// Generic viewer for the wind results body. The API's response schema is not fixed in its OpenAPI file,
// so this renders whatever comes back: scalars as a labelled grid, nested objects as collapsible groups,
// arrays of objects as small tables.

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v) && !isValidElement(v);
const isScalar = (v) => v === null || v === undefined || ["string", "number", "boolean"].includes(typeof v);

const label = (k) => String(k).replace(/_/g, " ").replace(/\s+/g, " ").trim().replace(/^./, (c) => c.toUpperCase());

const fmt = (v) => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000);
  return String(v);
};

function Table({ rows }) {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((c) => rows.some((r) => isScalar(r[c])));
  return (
    <div className="wm-table thin-scroll">
      <table>
        <thead><tr>{cols.map((c) => <th key={c}>{label(c)}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{isScalar(r[c]) ? fmt(r[c]) : "…"}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Node({ data, depth }) {
  if (Array.isArray(data)) {
    if (data.length === 0) return <p className="wm-muted">No entries</p>;
    if (data.every(isScalar)) return <div className="wm-chips">{data.map((v, i) => <span key={i} className="dx-chip">{fmt(v)}</span>)}</div>;
    if (data.every(isObj)) return <Table rows={data} />;
    return <div className="wm-stack">{data.map((v, i) => <Node key={i} data={v} depth={depth + 1} />)}</div>;
  }
  if (isObj(data)) {
    const entries = Object.entries(data);
    const scalars = entries.filter(([, v]) => isScalar(v));
    const nested = entries.filter(([, v]) => !isScalar(v));
    return (
      <div className="wm-stack">
        {scalars.length > 0 && (
          <dl className="wm-kv">
            {scalars.map(([k, v]) => (
              <div key={k}><dt>{label(k)}</dt><dd>{fmt(v)}</dd></div>
            ))}
          </dl>
        )}
        {nested.map(([k, v]) => (
          <details key={k} className="wm-group" open={depth < 1}>
            <summary>{label(k)}</summary>
            <Node data={v} depth={depth + 1} />
          </details>
        ))}
      </div>
    );
  }
  return <p>{fmt(data)}</p>;
}

export default function WindResultView({ data }) {
  const body = isObj(data) && Object.keys(data).length === 1 && data.data !== undefined ? data.data : data;
  if (body === null || body === undefined || (isObj(body) && !Object.keys(body).length)) {
    return <p className="wm-muted">The calculation returned no data.</p>;
  }
  return <Node data={body} depth={0} />;
}
