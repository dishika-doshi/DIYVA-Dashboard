import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";

// Set TUNNEL=1 when you open the app through a VS Code dev tunnel.
// The tunnel already serves HTTPS to the browser, so Vite itself must run
// on plain HTTP in that case.
const viaTunnel = process.env.TUNNEL === "1";

// Use your local HTTPS certs when running locally; skip them when tunneling
// or if the cert files are missing, instead of crashing at startup.
const keyUrl = new URL("./certs/dev-key.pem", import.meta.url);
const certUrl = new URL("./certs/dev-cert.pem", import.meta.url);
const httpsOptions =
  !viaTunnel && fs.existsSync(keyUrl) && fs.existsSync(certUrl)
    ? { key: fs.readFileSync(keyUrl), cert: fs.readFileSync(certUrl) }
    : undefined;

// Sign-in calls go through our own origin so the Auth Service's SameSite cookies work.
// The browser's Origin header is passed on untouched; the service checks it against its allow-list,
// which contains http://localhost:3000 - hence the port below.
const authProxy = (mode) => {
  const target = loadEnv(mode, process.cwd(), "VITE_").VITE_AUTH_API_BASE_URL || "";
  const { Agent } = target.startsWith("https:") ? https : http;
  return {
    "/auth-api": {
      target,
      changeOrigin: true,
      // Reuse connections: opening a new one per request to the Auth Service sometimes stalls for ~20 s.
      agent: new Agent({ keepAlive: true, maxSockets: 6 }),
      rewrite: (path) => path.replace(/^\/auth-api/, ""),
    },
  };
};

export default defineConfig(({ mode }) => ({
  base: "/",
  plugins: [react()],

  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    proxy: authProxy(mode),

    https: httpsOptions,

    allowedHosts: [
      "localhost",
      "127.0.0.1",
      "192.168.31.100",
      "192-168-31-100.sslip.io",
      "dashboard.diyprefab.com",
      ".devtunnels.ms", // any dev tunnel, e.g. hc7trzkh-5173.inc1.devtunnels.ms
    ],

    // Lets hot reload connect through the tunnel's HTTPS port.
    ...(viaTunnel ? { hmr: { clientPort: 443 } } : {}),
  },

  preview: {
    proxy: authProxy(mode),
    headers: {
      "Cache-Control":
        "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  },

  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // Heavy libraries get their own cached chunks instead of one huge bundle.
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom", "recoil"],
          charts: ["recharts"],
          pdf: ["pdfjs-dist"],
          sheets: ["xlsx-js-style", "file-saver"],
        },
      },
    },
  },

  optimizeDeps: {
    include: ["pdfjs-dist/build/pdf.worker.entry"],
  },

  worker: {
    format: "es",
    plugins: () => [],
  },
}));
