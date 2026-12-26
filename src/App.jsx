import { Navigate, Route, Routes } from "react-router-dom";
import React, { useEffect, useState } from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import RecoilNexus from "recoil-nexus";
import { toast } from "react-toastify";

// Layouts
import AuthLayout from "./Layouts/AuthLayout";
import AdminLayout from "./Layouts/AdminLayout";
import UnAuthLayout from "./Layouts/UnAuthLayout";

// Auth Pages
import Signin from "./Pages/Auth/Signin";
import Signup from "./Pages/Auth/Signup";
import ForgotPassword from "./Pages/Auth/ForgotPassword";
import ResetPassword from "./Pages/Auth/ResetPassword";
import VerifyEmail from "./Pages/Auth/VerifyEmail";
import OrganizationAccess from "./Pages/Auth/OrganizationAccess";
import InvitationLink from "./Pages/Auth/InvitationLink";
import AccountStatusPage from "./Pages/Auth/AccountStatusPage";
import NoAccessPage from "./Pages/Auth/NoAccessPage";
import {
  AUTH_EXPIRED_EVENT, clearCredentials, closeOrganization, currentOrganization, keepSessionAlive, withAccessToken,
} from "./Services/authSession";
import { getMe, selectOrganization } from "./Services/authApi";
import { appAccessFor, splitName } from "./Services/organizationAccess";

// State
import { AuthenticateState } from "./State/Auth";
import { userDetailsState, userRoleState, userPermissionsState, userIdState, userTypeState, userAccountState } from "./State/User";
import { socketState } from "./State/Socket";
import { backendUrl } from "./Utils/constant";
import { MOCK_MODE } from "./Config/env";
import { setMockActor } from "./Mock/mockServer";
import { getAccessibleRoutes, hasWorkspaceAccess } from "./Config/routeConfig";
import { ADMIN_HOME, getAdminRoutes } from "./Config/adminRoutes";
import { employeeListAtom, extractBasicEmployeeListAtom } from "./State/employee";
import { initializeSocket } from "./Services/SocketService";

// Helper component to wrap routes with appropriate layout.
// Defined at module scope so the layout keeps its identity across App
// re-renders (otherwise it remounts and replays its animations).
const RouteWithLayout = ({ children, layout }) => {
  const LayoutComponent = layout;
  return <LayoutComponent>{children}</LayoutComponent>;
};

const App = () => {
  const authState = useRecoilValue(AuthenticateState);
  const [userDetails, setUserDetails] = useRecoilState(userDetailsState);
  const [userRole, setUserRole] = useRecoilState(userRoleState);
  const [userAccountDetails, setUserAccountDetails] = useRecoilState(userAccountState)
  const [, setUserType] = useRecoilState(userTypeState)
  const [, setUserId] = useRecoilState(userIdState);
  const [userPermissions, setUserPermissions] = useRecoilState(userPermissionsState);
  const [, setEmployees] = useRecoilState(employeeListAtom);
  const [, setExtractBasicEmployeeList] = useRecoilState(extractBasicEmployeeListAtom)
  const setSocket = useSetRecoilState(socketState);

  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState("");

  useEffect(() => {
    if (authState.isLogedIn) {
      getUserDetails();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.isLogedIn]);

  useEffect(() => {
    if (authState.token) {
      fetchEmployees()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.token])

  // Session ended (sign-out, or the refresh token no longer works): return to sign-in.
  useEffect(() => {
    const onExpired = () => {
      clearCredentials();
      window.location.replace("/auth/signin");
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    const stop = keepSessionAlive();
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
      stop();
    };
  }, []);

  useEffect(() => {
    const cleanup = initializeSocket(setSocket, userDetails);
    return cleanup;
  }, [userDetails, setSocket]);


  // The Auth Service decides who this is and what they may do in the open organization. This runs
  // on every load, so a removed or suspended member loses access here.
  const getUserDetails = async () => {
    setBootError("");
    setLoading(true);
    try {
      const { id, name } = currentOrganization();
      const [me, context] = await withAccessToken((t) => Promise.all([getMe(t), selectOrganization(t, id)]));
      const { role, accountType } = appAccessFor(context);

      // Everything the Auth Service doesn't hold (phones, departments) still comes from the app's own store.
      const response = await fetch(`${backendUrl}/users/get-user-by-id`);
      if (!response.ok) throw new Error("We couldn't load your profile.");
      const { user } = await response.json();

      // The local mock signs its audit entries with the person who is really signed in.
      if (MOCK_MODE) setMockActor(splitName(me.display_name));
      fetchEmployees();

      setUserDetails({
        ...user,
        ...splitName(me.display_name),
        email: me.display_email,
        account_status: me.email_verified_at ? "verified" : "pending",
        role,
        account_type: accountType,
        organization_name: context.membership.tenant_name || name,
      });
      setUserAccountDetails({ role, account_type: accountType });
      setUserRole(role);
      setUserId(user.user_id);
      setUserType(accountType === "platform_provider");
      setUserPermissions(context.permissions);

      const grantedAs = sessionStorage.getItem("accessGranted");
      if (grantedAs) {
        sessionStorage.removeItem("accessGranted");
        toast.success(`Signed in to ${context.membership.tenant_name || name} as ${grantedAs}.`);
      }
      setLoading(false);
    } catch (error) {
      if (error.status === 401) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      } else if (error.status === 403 || error.status === 404) {
        closeOrganization();
        window.location.replace("/auth/continue?step=select");
      } else {
        setBootError(error.message);
        setLoading(false);
      }
    }
  };

  const fetchEmployees = async () => {
    try {
      const response = await fetch(`${backendUrl}/users/get-users-company-by-id`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authState.token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch employees');

      const data = await response.json();
      setEmployees(data?.users);
      const userBasic = extractUserBasicInfo(data?.users)
      setExtractBasicEmployeeList(userBasic)
    } catch (error) {
      console.error('Error fetching employees:', error);
    }
  };

  function extractUserBasicInfo(users) {
    return users.map(user => ({
      id: user.user_id,
      name: `${user.first_name} ${user.last_name}`,
      email: user.email,
      role: user.role || 'employee'
    }));
  }

  if (loading && authState.token) {
    return (
      <div className="tw-h-screen tw-w-full tw-flex tw-items-center tw-justify-center">
        <div className="tw-w-20 tw-h-20 tw-border-4 tw-border-transparent tw-border-t-blue-400 tw-rounded-full tw-animate-spin">
          <div className="tw-w-16 tw-h-16 tw-border-4 tw-border-transparent tw-border-t-red-400 tw-rounded-full tw-animate-spin"></div>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div role="alert" className="tw-flex tw-h-screen tw-flex-col tw-items-center tw-justify-center tw-gap-4 tw-px-6 tw-text-center">
        <h1 className="tw-text-xl tw-font-bold tw-text-slate-900">We couldn&apos;t verify your access</h1>
        <p className="tw-text-sm tw-text-slate-600">{bootError}</p>
        <button type="button" onClick={getUserDetails} className="tw-rounded-xl tw-bg-[#0b4a4c] tw-px-5 tw-py-2.5 tw-text-sm tw-font-semibold tw-text-white">
          Try again
        </button>
      </div>
    );
  }

  // Get allowed routes
  const accessibleRoutes = getAccessibleRoutes(userAccountDetails, userRole, userPermissions);
  const adminRoutes = getAdminRoutes(userAccountDetails, userRole, userPermissions);

  let account_status = (userRole !== "" && userRole !== undefined) ? userDetails?.account_status : "error";

  return (
    <>
      <RecoilNexus />
      <Routes>
        {/* Always accessible routes - use UnAuthLayout for everyone */}
        <Route
          path="/verify-email"
          element={
            <RouteWithLayout layout={UnAuthLayout}>
              <VerifyEmail />
            </RouteWithLayout>
          }
        />
        <Route
          path="/auth/continue"
          element={<OrganizationAccess />}
        />
        <Route path="/invitations/accept" element={<InvitationLink />} />
        <Route path="/accept-invitation" element={<InvitationLink />} />
        <Route
          path="/reset-password"
          element={
            <RouteWithLayout layout={UnAuthLayout}>
              <ResetPassword />
            </RouteWithLayout>
          }
        />
        <Route
          path="/auth/forgot-password"
          element={
            <RouteWithLayout layout={UnAuthLayout}>
              <ForgotPassword />
            </RouteWithLayout>
          }
        />

        {/* <Route
          path="/account"
          element={
            <RouteWithLayout layout={UnAuthLayout}>
              <AccountStatusPage status={account_status} />
            </RouteWithLayout>
          }
        /> */}

        {/* Unauthenticated routes */}
        {!authState.isLogedIn && (
          <>
            <Route
              path="/auth/signin"
              element={
                <RouteWithLayout layout={UnAuthLayout}>
                  <Signin />
                </RouteWithLayout>
              }
            />
            <Route
              path="/auth/signup"
              element={
                <RouteWithLayout layout={UnAuthLayout}>
                  <Signup />
                </RouteWithLayout>
              }
            />
            <Route path="/*" element={<Navigate to="/auth/signin" />} />
          </>
        )}

        {/* Authenticated routes */}
        {authState.isLogedIn && (
          account_status === "pending" || account_status === "verified" ? (
            <>
              {/* Main application routes with AuthLayout */}
              {/* <Route
                path="/account"
                element={
                  <RouteWithLayout layout={AuthLayout}>
                    <AccountStatusPage status={account_status} />
                  </RouteWithLayout>
                }
              /> */}

              {accessibleRoutes.map(({ path, element }, i) => (
                <Route
                  key={i}
                  path={path}
                  element={
                    <RouteWithLayout layout={AuthLayout}>
                      {React.createElement(element)}
                    </RouteWithLayout>
                  }
                />
              ))}

              {/* Admin dashboard: separate layout, sidebar and addresses */}
              {adminRoutes.map(({ path, element }) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <RouteWithLayout layout={AdminLayout}>
                      {React.createElement(element)}
                    </RouteWithLayout>
                  }
                />
              ))}
              {adminRoutes.length > 0 && <Route path={`${ADMIN_HOME}/*`} element={<Navigate to={ADMIN_HOME} replace />} />}

              {!hasWorkspaceAccess(accessibleRoutes) ? (
                <Route path="/*" element={<NoAccessPage />} />
              ) : (
                <Route path="/*" element={<Navigate to="/" />} />
              )}
            </>
          ) : (
            /* Account status issue routes */
            <>
              <Route path="/account" element={<AccountStatusPage status={account_status} />} />
              <Route path="/*" element={<Navigate to="/account" />} />
            </>
          )
        )}
      </Routes>
    </>
  );
};

export default App;
