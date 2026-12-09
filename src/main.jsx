import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { RecoilRoot } from "recoil";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { Slide, ToastContainer } from "react-toastify";
import { google_client_id } from "./Utils/constant.js";
import { MOCK_MODE } from "./Config/env";
import { installApiClient } from "./Services/apiClient";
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

installApiClient({ mockMode: MOCK_MODE });
const application = (
  <RecoilRoot>
    <BrowserRouter>
      <RouteErrorBoundary resetKey="app">
        <App />
      </RouteErrorBoundary>
      <ToastContainer
        position="top-right"
        autoClose={2500}
        limit={3}
        newestOnTop
        hideProgressBar={false}
        closeButton
        closeOnClick
        pauseOnFocusLoss={false}
        pauseOnHover
        draggable
        theme="light"
        transition={Slide}
      />
    </BrowserRouter>
  </RecoilRoot>
);

root.render(
  MOCK_MODE ? application : (
    <GoogleOAuthProvider clientId={google_client_id}>
      {application}
    </GoogleOAuthProvider>
  )
);