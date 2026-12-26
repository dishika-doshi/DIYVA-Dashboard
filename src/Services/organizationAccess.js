// Turns what the Auth Service says about a membership into what this app understands.

export const KIND_LABELS = { customer: "Customer", employee: "Employee", partner: "Partner", provider: "Provider" };

export const isUsable = (m) => m.status === "active" && ["approved", "not_required"].includes(m.approval);

/** Why a membership cannot be opened, or null when it can. */
export function blockedReason(m) {
  if (isUsable(m)) return null;
  if (m.status === "suspended") return "Suspended";
  if (m.approval === "rejected") return "Declined";
  if (m.status === "invited") return "Invited";
  if (m.approval === "pending") return "Awaiting approval";
  return "Unavailable";
}

/** App role and account type for a verified organization context (least access by default). */
export function appAccessFor({ owner, membership }) {
  if (owner) return { role: "superadmin", accountType: "platform_provider" };
  if (membership?.kind === "employee" || membership?.kind === "provider") {
    return { role: "employee", accountType: "platform_provider" };
  }
  if (membership?.kind === "partner") return { role: "partner", accountType: "partner" };
  return { role: "customer", accountType: "customer" };
}

export function splitName(displayName) {
  const [first = "", ...rest] = (displayName || "").trim().split(/\s+/);
  return { first_name: first, last_name: rest.join(" ") };
}

export const initialsOf = (text) =>
  (text || "?").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

/** ["user.read", "user.assign_role"] -> [{ resource: "User", actions: "read, assign role" }] */
export function groupPermissions(permissions = []) {
  const groups = new Map();
  for (const code of permissions) {
    const [resource, action = ""] = code.split(".");
    groups.set(resource, [...(groups.get(resource) || []), action.replaceAll("_", " ")]);
  }
  return [...groups].map(([resource, actions]) => ({
    resource: resource.charAt(0).toUpperCase() + resource.slice(1).replaceAll("_", " "),
    actions: actions.join(", "),
  }));
}

/** Accepts a pasted email link (#token= or ?token=) or the bare code. */
export function extractToken(input) {
  const value = (input || "").trim();
  try {
    const url = new URL(value);
    return new URLSearchParams(url.hash.slice(1)).get("token") || url.searchParams.get("token") || "";
  } catch {
    return value;
  }
}
