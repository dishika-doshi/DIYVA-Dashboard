import { Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useRecoilValue } from "recoil";
import EngineeringSidebar from "../Common/Sidebar/EngineeringSidebar";
import EmailVerificationPopup from "../Components/Shared/EmailVerificationPopup";
import RouteErrorBoundary from "../Components/Shared/RouteErrorBoundary";
import { userDetailsState } from "../State/User";
import "../Utils/theme"; // applies the saved light / dark theme and loads its styles

const PageLoader = () => (
  <div style={{ display: "flex", justifyContent: "center", padding: 80 }}>
    <div className="tw-w-10 tw-h-10 tw-border-4 tw-border-transparent tw-border-t-blue-400 tw-rounded-full tw-animate-spin" />
  </div>
);

const AuthLayout = ({ children }) => {
  const userDetails = useRecoilValue(userDetailsState);
  const location = useLocation();
  const [showVerificationPopup, setShowVerificationPopup] = useState(false);

  useEffect(() => {
    setShowVerificationPopup(userDetails?.account_status === "pending");
  }, [userDetails]);

  return (
    <div style={{ display: "flex", height: "100vh", width: "100vw", overflow: "hidden", background: "var(--bg)" }}>
      <style>{`
        .app-main { padding: 24px; }
        @media (max-width: 900px) { .app-main { padding: 68px 14px 20px; } }
      `}</style>
      <EngineeringSidebar />
      <main
        key={location.pathname}
        className="page-enter app-main"
        style={{ flex: 1, minWidth: 0, overflowY: "auto", overflowX: "hidden" }}
      >
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<PageLoader />}>{children}</Suspense>
        </RouteErrorBoundary>
      </main>
      {showVerificationPopup && <EmailVerificationPopup userDetails={userDetails} onClose={() => setShowVerificationPopup(false)} />}
    </div>
  );
};

export default AuthLayout;
