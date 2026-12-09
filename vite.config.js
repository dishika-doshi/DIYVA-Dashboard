import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";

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

export default defineConfig({
  base: "/",
  plugins: [react()],

  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,

    https: httpsOptions,

    allowedHosts: [
      "localhost",
      "127.0.0.1",
      "192.168.31.100",
      "192-168-31-100.sslip.io",
      "dashboard.diyprefab.com",
      ".devtunnels.ms", // any dev tunnel, e.g. hc7trzkh-5173.inc1.devtunnels.ms
    ],

    // Keep the browser on the HTTPS frontend origin while the engineering API runs on LAN HTTP.
    proxy: {
      "/engineering-api": {
        target: "http://192.168.31.64:8000",
        changeOrigin: true,
        timeout: 300000,
        proxyTimeout: 300000,
        rewrite: (path) => path.replace(/^\/engineering-api/, ""),
      },
    },

    // Lets hot reload connect through the tunnel's HTTPS port.
    ...(viaTunnel ? { hmr: { clientPort: 443 } } : {}),
  },

  preview: {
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
});
