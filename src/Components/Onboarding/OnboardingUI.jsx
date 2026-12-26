// Building blocks for the organization access screens (styles: Styles/onboarding.css).
import { ArrowLeft, Check, CircleAlert, Loader2 } from "lucide-react";
import { groupPermissions, initialsOf } from "../../Services/organizationAccess";

const AVATAR_COLORS = ["#0b4a4c", "#8a6a2c", "#3b6d92", "#6b5591", "#8a4b3c", "#3f6b46"];
const colorFor = (name) => AVATAR_COLORS[[...(name || "")].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

export const OrgAvatar = ({ name, size = 40, brand = false }) => (
  <span
    className="ob-avatar" aria-hidden="true"
    style={{ width: size, height: size, fontSize: size * 0.34, background: brand ? AVATAR_COLORS[0] : colorFor(name), borderRadius: brand ? "50%" : undefined }}
  >
    {initialsOf(name)}
  </span>
);

export const Card = ({ width = 520, center = false, className = "", children, ...props }) => (
  <section className={`ob-card ${center ? "ob-center" : ""} ${className}`} style={{ maxWidth: width }} {...props}>{children}</section>
);

export const Button = ({ primary = false, wide = false, loading = false, icon: Icon, trailing: Trailing, children, ...props }) => (
  <button type="button" className={`ob-btn ${primary ? "is-primary" : ""} ${wide ? "is-wide" : ""}`} {...props} disabled={props.disabled || loading}>
    {loading ? <Loader2 size={17} className="tw-animate-spin" /> : Icon && <Icon size={17} />}
    {children}
    {!loading && Trailing && <Trailing size={16} />}
  </button>
);

export const BackLink = ({ onClick, children = "Back to options" }) => (
  <button type="button" className="ob-link ob-back" onClick={onClick}><ArrowLeft size={15} /> {children}</button>
);

export const Badge = ({ tone = "", icon: Icon, children }) => (
  <span className={`ob-badge ${tone && `is-${tone}`}`}>{Icon && <Icon size={13} />}{children}</span>
);

export const Callout = ({ tone = "", icon: Icon = CircleAlert, children }) => (
  <div className={`ob-callout ${tone && `is-${tone}`}`} role={tone === "bad" ? "alert" : "status"}><Icon size={17} /><div>{children}</div></div>
);

/** facts: [[label, value], ...] */
export const Facts = ({ facts }) => (
  <dl className="ob-panel">
    {facts.filter(([, value]) => value).map(([label, value]) => (
      <div className="ob-fact" key={label}><dt>{label}</dt><dd>{value}</dd></div>
    ))}
  </dl>
);

/** steps: [{ title, detail }]; `current` is the index in progress, everything before it is done. */
export const Steps = ({ steps, current }) => (
  <ul className="ob-panel" aria-live="polite">
    {steps.map(({ title, detail }, i) => {
      const state = i < current ? "done" : i === current ? "active" : "waiting";
      return (
        <li className={`ob-step is-${state}`} key={title}>
          <span className="ob-dot">{state === "done" && <Check size={12} strokeWidth={3.5} />}</span>
          <div><b>{title}</b><small>{detail}</small></div>
        </li>
      );
    })}
  </ul>
);

export const Permissions = ({ permissions }) => {
  const groups = groupPermissions(permissions);
  if (!groups.length) return null;
  return (
    <div className="ob-perms">
      <h2>Included permissions</h2>
      <ul>
        {groups.map(({ resource, actions }) => (
          <li key={resource}><Check size={14} strokeWidth={3} /><div>{resource} <span>{actions}</span></div></li>
        ))}
      </ul>
    </div>
  );
};
