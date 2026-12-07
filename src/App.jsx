import { Navigate, Route, Routes } from "react-router-dom";
import React, { useEffect, useState } from "react";
import { useRecoilState, useSetRecoilState } from "recoil";
import RecoilNexus from "recoil-nexus";

// Layouts
import AuthLayout from "./Layouts/AuthLayout";
import UnAuthLayout from "./Layouts/UnAuthLayout";

// Auth Pages
import Signin from "./Pages/Auth/Signin";
import Signup from "./Pages/Auth/Signup";
import ForgotPassword from "./Pages/Auth/ForgotPassword";
import ResetPassword from "./Pages/Auth/ResetPassword";
import VerifyEmail from "./Pages/Auth/VerifyEmail";
import PostLogin from "./Pages/Auth/PostLogin";
import AccountStatusPage from "./Pages/Auth/AccountStatusPage";
import NoAccessPage from "./Pages/Auth/NoAccessPage";
import { AUTH_EXPIRED_EVENT, TOKEN_REFRESHED_EVENT, TOKEN_KEY } from "./Services/apiClient";

// State
import { AuthenticateState, DEV_BYPASS_AUTH } from "./State/Auth";
import { userDetailsState, userRoleState, userPermissionsState, userIdState, userTypeState, userAccountState } from "./State/User";
import { socketState } from "./State/Socket";
import { account_type, backendUrl } from "./Utils/constant";
import { getAccessibleRoutes, hasWorkspaceAccess } from "./Config/routeConfig";
// import { decodeJwt } from "./Utils/Functions/utils";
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
  const [authState, setAuthState] = useRecoilState(AuthenticateState);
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

  useEffect(() => {
    if (DEV_BYPASS_AUTH) {
      applyDevMockUser();
      return;
    }
    if (authState.isLogedIn) {
      getUserDetails();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.isLogedIn]);

  useEffect(() => {
    if (authState.token && !DEV_BYPASS_AUTH) {
      fetchEmployees()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.token])

  // Session ended (sign-out, or the refresh token no longer works): start clean at sign-in.
  // A refreshed access token is mirrored into app state.
  useEffect(() => {
    const onExpired = () => {
      localStorage.removeItem(TOKEN_KEY);
      if (!window.location.pathname.startsWith("/auth/")) {
        window.location.replace("/auth/signin");
      }
    };
    const onRefreshed = (e) => setAuthState((prev) => ({ ...prev, token: e.detail }));
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    window.addEventListener(TOKEN_REFRESHED_EVENT, onRefreshed);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
      window.removeEventListener(TOKEN_REFRESHED_EVENT, onRefreshed);
    };
  }, [setAuthState]);

  useEffect(() => {
    const cleanup = initializeSocket(setSocket, userDetails);
    return cleanup;
  }, [userDetails, setSocket]);


  // DEV ONLY: fake logged-in user so you can work on the UI without a backend login.
  // Change VITE_DEV_ROLE in .env.local (superadmin | admin | employee) to preview other roles.
  const applyDevMockUser = () => {
    const role = import.meta.env.VITE_DEV_ROLE || "superadmin";
    const mockUser = {
      user_id: "dev-user-1",
      first_name: "Dev",
      last_name: "User",
      email: "dev@example.com",
      role,
      account_type: account_type.platform_provider,
      account_status: "verified",
      permissions: [],
    };
    setUserDetails(mockUser);
    setUserAccountDetails({ role, account_type: account_type.platform_provider });
    setUserRole(role);
    setUserId(mockUser.user_id);
    setUserType(true);
    setUserPermissions([]);
    setLoading(false);
  };

  const getUserDetails = async () => {
    try {
      const response = await fetch(`${backendUrl}/users/get-user-by-id`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authState.token}`
        }
      });

      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem("token");
          setAuthState({ token: null, isLogedIn: false });
        } else if (response.status === 403) {
          setUserRole("");
        } else {
          setUserRole("");
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      // const token_json = decodeJwt(authState.token);

      setUserDetails(data?.user);

      const role = data?.user?.role;
      const userType = data?.user?.account_type;

      // console.log("///////////////////////////", role, userType)

      let finalAccountType = "";

      if (userType === account_type.customer) {
        finalAccountType = account_type.customer;
      } else if (userType === account_type.platform_provider) {
        finalAccountType = account_type.platform_provider;
      } else if (userType === account_type.partner) {
        finalAccountType = account_type.partner;
      } else {
        finalAccountType = "";
      }

      let finalUserRole = null;

      if (userType === account_type.customer) {
        finalUserRole = account_type.customer;
      } else if (userType === account_type.platform_provider) {
        finalUserRole = role || null;
      } else if (userType === account_type.partner) {
        finalUserRole = account_type.partner;
      }
      // console.log("-------", finalUserRole)
      setUserAccountDetails({
        role: userType === account_type.platform_provider ? finalUserRole : role,
        account_type: finalAccountType,
      });

      setUserRole(finalUserRole);
      setUserId(data?.user?.user_id);
      setUserType(userType === account_type.platform_provider);

      const permissions = extractPermissions(data?.user);
      setUserPermissions(permissions || []);

      setLoading(false);

    } catch (error) {
      console.error('Error fetching user:', error);
      setLoading(false);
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

  const extractPermissions = (userData) => {
    if (!userData) return [];
    if (Array.isArray(userData.permissions)) return userData.permissions;
    if (Array.isArray(userData.user_permissions)) return userData.user_permissions;
    if (Array.isArray(userData.rbac_permissions)) {
      return userData.rbac_permissions.map(p => typeof p === 'string' ? p : p.permission_code);
    }
    return [];
  };

  if (loading && authState.token) {
    return (
      <div className="tw-h-screen tw-w-full tw-flex tw-items-center tw-justify-center">
        <div className="tw-w-20 tw-h-20 tw-border-4 tw-border-transparent tw-border-t-blue-400 tw-rounded-full tw-animate-spin">
          <div className="tw-w-16 tw-h-16 tw-border-4 tw-border-transparent tw-border-t-red-400 tw-rounded-full tw-animate-spin"></div>
        </div>
      </div>
    );
  }

  // Get allowed routes
  const accessibleRoutes = getAccessibleRoutes(userAccountDetails, userRole, userPermissions);
  // console.log(accessibleRoutes)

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
          element={
            <RouteWithLayout layout={UnAuthLayout}>
              <PostLogin />
            </RouteWithLayout>
          }
        />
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