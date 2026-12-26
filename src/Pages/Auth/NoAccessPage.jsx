import { ShieldOff } from "lucide-react";
import { endSession } from "../../Services/session";
import { currentOrganization } from "../../Services/authSession";

// Shown to signed-in users whose role in the open organization has no screens in this application.
export default function NoAccessPage() {
  const organization = currentOrganization()?.name;
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg, #f6f8fb)", padding: 24 }}>
      <div className="dx-card" style={{ maxWidth: 440, padding: 36, textAlign: "center" }}>
        <ShieldOff size={40} style={{ margin: "0 auto 12px", display: "block", color: "var(--bad, #d33)" }} />
        <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>No access to this application</h1>
        <p style={{ color: "var(--text-3, #667)", fontSize: 14, margin: "0 0 20px" }}>
          Your membership in {organization || "this organization"} does not include the engineering
          workspace. Ask an administrator there to update it, or open another organization.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button className="dx-btn" onClick={endSession}>Sign out</button>
          <button className="dx-btn dx-btn-primary" onClick={() => window.location.assign("/auth/continue?step=select")}>
            Switch organization
          </button>
        </div>
      </div>
    </div>
  );
}
