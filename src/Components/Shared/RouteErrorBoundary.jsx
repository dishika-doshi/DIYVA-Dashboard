import React from "react";
import { AlertTriangle } from "lucide-react";

// Catches render errors in a screen so one failing page never blanks the whole app.
// Changing `resetKey` (e.g. the route) clears the error.
export default class RouteErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Screen crashed:", error, info?.componentStack);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="dx-card" style={{ maxWidth: 520, margin: "60px auto", padding: 32, textAlign: "center" }}>
        <AlertTriangle size={36} style={{ color: "var(--bad)", margin: "0 auto 12px", display: "block" }} />
        <h2 style={{ margin: "0 0 6px", color: "var(--text)" }}>This screen hit a problem</h2>
        <p style={{ color: "var(--text-3)", fontSize: 14, margin: "0 0 18px" }}>
          Your data is safe. Reload the screen, or go back and try again.
        </p>
        <details style={{ margin: "0 auto 18px", maxWidth: 440, textAlign: "left", color: "var(--text-3)", fontSize: 12 }}>
          <summary style={{ cursor: "pointer", marginBottom: 8 }}>Technical details</summary>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 }}>
            {this.state.error?.message || String(this.state.error)}
          </pre>
        </details>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <button className="dx-btn dx-btn-primary" onClick={() => this.setState({ error: null })}>Try again</button>
          <button className="dx-btn dx-btn-ghost" onClick={() => window.location.assign(this.props.home || "/dashboard")}>Go to Dashboard</button>
        </div>
      </div>
    );
  }
}
