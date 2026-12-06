import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { RecoilRoot } from "recoil";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { Bounce, ToastContainer } from "react-toastify";
import { google_client_id } from "./Utils/constant.js";
import { missingEnv } from "./Config/env";
import { installApiClient } from "./Services/apiClient";
import ConfigError from "./Pages/ConfigError.jsx";
import RouteErrorBoundary from "./Components/Shared/RouteErrorBoundary.jsx";

// Unregister service workers to prevent stale code and MIME type errors
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister();
    }
  });
}

const root = createRoot(document.getElementById("root"));

if (missingEnv.length > 0) {
  root.render(<ConfigError missing={missingEnv} />);
} else {
  installApiClient();
  root.render(
    <GoogleOAuthProvider clientId={google_client_id}>
      <RecoilRoot>
        <BrowserRouter>
          <RouteErrorBoundary resetKey="app">
            <App />
          </RouteErrorBoundary>
          <ToastContainer
            position="top-right"
            autoClose={3000}
            hideProgressBar={false}
            newestOnTop={false}
            closeOnClick={false}
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
            theme="colored"
            transition={Bounce}
          />
        </BrowserRouter>
      </RecoilRoot>
    </GoogleOAuthProvider>
  );
}
