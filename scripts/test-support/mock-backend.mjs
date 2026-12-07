// Tiny stand-in for the real backend, used only by scripts/verify-backend.test.mjs.
import http from "node:http";

const port = Number(process.argv[2] || 4012);
http
  .createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    const url = req.url.split("?")[0];
    if (url === "/v1/auth/csrf") return res.end(JSON.stringify({ csrf_token: "c" }));
    if (url.startsWith("/api/v1/")) {
      if (req.headers.authorization !== "Bearer tok") {
        res.statusCode = 401;
        return res.end("{}");
      }
      if (url.endsWith("/get-projects")) return res.end(JSON.stringify({ data: [{ project_id: "P1", project_name: "Plant" }] }));
      if (url === "/api/v1/project/P1/processed-docs") {
        return res.end(JSON.stringify({ data: [{ process_id: "A", version_list: [
          { process_id: "A", version: 1, status: "approved", process_type: "qrf", created_at: "2026-01-01", approved_at: "2026-01-02" }] }] }));
      }
      if (url === "/api/v1/project/P1/companies") return res.end(JSON.stringify({ data: {} }));
      if (url === "/api/v1/boq/calculation/process/A") return res.end(JSON.stringify({ data: [{ run_id: "w", status: "completed", created_at: "2026-02-01" }] }));
    }
    res.statusCode = 404;
    res.end("{}");
  })
  .listen(port, () => console.log("ready"));
