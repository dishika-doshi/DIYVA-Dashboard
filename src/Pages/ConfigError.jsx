// Rendered instead of the app when required environment variables are missing, so a
// misconfigured deployment fails loudly rather than talking to the wrong server.
export default function ConfigError({ missing }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui, sans-serif", padding: 24 }}>
      <div style={{ maxWidth: 520, border: "1px solid #f3c2c2", background: "#fff6f6", borderRadius: 14, padding: 28 }}>
        <h1 style={{ margin: "0 0 8px", fontSize: 20, color: "#a11" }}>Application is not configured</h1>
        <p style={{ margin: "0 0 12px", color: "#444", fontSize: 14 }}>
          These environment variables must be set when the app is built:
        </p>
        <ul style={{ margin: "0 0 12px", color: "#222", fontSize: 14 }}>
          {missing.map((m) => (
            <li key={m}><code>{m}</code></li>
          ))}
        </ul>
        <p style={{ margin: 0, color: "#666", fontSize: 13 }}>See <code>.env.example</code> and <code>DEPLOYMENT.md</code>.</p>
      </div>
    </div>
  );
}
