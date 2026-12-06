import { ShieldOff } from "lucide-react";
import { endSession } from "../../Services/session";

// Shown to signed-in users whose role has no screens in this application.
export default function NoAccessPage() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg, #f6f8fb)", padding: 24 }}>
      <div className="dx-card" style={{ maxWidth: 440, padding: 36, textAlign: "center" }}>
        <ShieldOff size={40} style={{ margin: "0 auto 12px", display: "block", color: "var(--bad, #d33)" }} />
        <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>No access to this application</h1>
        <p style={{ color: "var(--text-3, #667)", fontSize: 14, margin: "0 0 20px" }}>
          Your account is signed in but does not have an employee, admin or super-admin role for the
          engineering workspace. Ask an administrator to update your role.
        </p>
        <button className="dx-btn dx-btn-primary" onClick={endSession}>Sign out</button>
      </div>
    </div>
  );
}
