// Everything after "Signed in" in the sign-in flowchart (route: /auth/continue).
//   Account access:  Limited -> Account setup
//                    Full    -> Workspace memberships:
//        None             -> Welcome to DIYPREFAB -> Create workspace or open invitation
//        One usable       -> Open workspace
//        Several usable   -> Choose workspace -> Open workspace
//        Pending approval -> Show approval status
//
// The access token from login is kept in sessionStorage (see authApi.savePendingSession) until a
// workspace is opened; only then is localStorage "token" set, which is what switches the main app on.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Clock,
  MailOpen,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserCog,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
  acceptInvitation,
  clearPendingSession,
  createTenant,
  getMemberships,
  logoutFromAuthService,
  readPendingSession,
  refreshSession,
  savePendingSession,
  selectTenant,
} from "../../Services/authApi";
import { AuthAlert, AuthField, FormHeader, GhostButton, PrimaryButton } from "../../Components/Auth/AuthUI";
import { EASE, fadeUp } from "../../Components/Auth/authMotion";

const viewVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE, staggerChildren: 0.06 } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.15 } },
};

const isUsable = (m) => m.status === "active" && ["approved", "not_required"].includes(m.approval);

const statusInfo = (m) => {
  if (m.approval === "rejected") return { label: "Request declined", tone: "tw-bg-rose-50 tw-text-rose-600" };
  if (m.status === "suspended") return { label: "Access suspended", tone: "tw-bg-rose-50 tw-text-rose-600" };
  if (m.approval === "pending") return { label: "Waiting for approval", tone: "tw-bg-amber-50 tw-text-amber-600" };
  return { label: "Invitation not accepted", tone: "tw-bg-slate-100 tw-text-slate-500" };
};

// Accepts a pasted invitation link (…?token=… / …#token=…) or the bare code.
const extractToken = (input) => {
  const value = input.trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    const fromHash = new URLSearchParams(url.hash.replace(/^#/, "")).get("token");
    return fromHash || url.searchParams.get("token") || value;
  } catch {
    return value;
  }
};

const Spinner = () => (
  <div className="tw-flex tw-justify-center tw-py-8">
    <span className="tw-h-10 tw-w-10 tw-animate-spin tw-rounded-full tw-border-4 tw-border-blue-100 tw-border-t-[#0072ff]" />
  </div>
);

const IconBadge = ({ icon: Icon, tone }) => (
  <motion.div variants={fadeUp} className="tw-flex tw-justify-center">
    <div className={`tw-flex tw-h-14 tw-w-14 tw-items-center tw-justify-center tw-rounded-full ${tone}`}>
      <Icon size={26} />
    </div>
  </motion.div>
);

const PostLogin = () => {
  const navigate = useNavigate();
  const startedRef = useRef(false);
  const tokenRef = useRef("");

  // loading | setup | welcome | choose | pending | opening | error
  const [stage, setStage] = useState("loading");
  const [error, setError] = useState("");
  const [usable, setUsable] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [openingId, setOpeningId] = useState("");

  // Welcome screen
  const [mode, setMode] = useState(null); // null | "create" | "invite"
  const [workspaceName, setWorkspaceName] = useState("");
  const [inviteInput, setInviteInput] = useState("");

  const backToSignIn = useCallback(() => {
    clearPendingSession();
    navigate("/auth/signin", { replace: true });
  }, [navigate]);

  const signOut = async () => {
    try {
      await logoutFromAuthService();
    } catch {
      /* best effort */
    }
    backToSignIn();
  };

  // Runs an API call with the pending access token; on a 401 it refreshes once and retries.
  const call = useCallback(async (fn) => {
    try {
      return await fn(tokenRef.current);
    } catch (err) {
      if (err?.status !== 401) throw err;
      const renewed = await refreshSession();
      if (!renewed?.access_token) throw err;
      tokenRef.current = renewed.access_token;
      savePendingSession(renewed);
      return fn(tokenRef.current);
    }
  }, []);

  // "Open workspace"
  const openWorkspace = useCallback(
    async ({ tenant_id, tenant_name }) => {
      setError("");
      setOpeningId(tenant_id);
      setStage("opening");
      try {
        await call((t) => selectTenant(t, tenant_id));
        localStorage.setItem("token", tokenRef.current);
        localStorage.setItem("tenantId", tenant_id);
        if (tenant_name) localStorage.setItem("tenantName", tenant_name);
        clearPendingSession();
        window.location.assign("/"); // full load so the app boots with the new token
      } catch (err) {
        console.error("Opening workspace failed:", err);
        setOpeningId("");
        if (err?.status === 404) {
          setError("You no longer have access to that workspace.");
          loadMemberships();
        } else {
          setError(err?.message || "We couldn't open that workspace. Please try again.");
          setStage("choose");
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [call]
  );

  // Workspace memberships -> one of the five outcomes in the chart
  const route = useCallback(
    (memberships) => {
      const ok = memberships.filter(isUsable);
      if (ok.length === 1) {
        openWorkspace(ok[0]);
      } else if (ok.length > 1) {
        setUsable(ok);
        setStage("choose");
      } else {
        const waiting = memberships.filter((m) => m.status !== "invited");
        if (waiting.length > 0) {
          setBlocked(waiting);
          setStage("pending");
        } else {
          setStage("welcome");
        }
      }
    },
    [openWorkspace]
  );

  const loadMemberships = useCallback(async () => {
    setStage("loading");
    try {
      route(await call(getMemberships));
    } catch (err) {
      console.error("Loading workspaces failed:", err);
      if (err?.status === 401) {
        backToSignIn();
        return;
      }
      setError(err?.message || "We couldn't load your workspaces.");
      setStage("error");
    }
  }, [call, route, backToSignIn]);

  // Account access: Limited / Full
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const session = readPendingSession();
    if (!session) {
      navigate("/auth/signin", { replace: true });
      return;
    }
    tokenRef.current = session.access_token;
    if (session.access !== "full") {
      setStage("setup");
      return;
    }
    loadMemberships();
  }, [navigate, loadMemberships]);

  // "Check again" on Account setup: ask the service whether access is full now
  const recheckAccess = async () => {
    setError("");
    setBusy(true);
    try {
      const renewed = await refreshSession();
      if (renewed?.access_token) {
        tokenRef.current = renewed.access_token;
        savePendingSession(renewed);
        if (renewed.access === "full") {
          await loadMemberships();
          return;
        }
      }
      setError("Your account setup isn't finished yet.");
    } catch (err) {
      setError(err?.status === 401 ? "Your session has ended. Please sign in again." : err?.message || "Couldn't check right now.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    if (!workspaceName.trim()) {
      setError("Enter a workspace name.");
      return;
    }
    setBusy(true);
    try {
      const tenant = await call((t) => createTenant(t, workspaceName));
      await openWorkspace({ tenant_id: tenant.id, tenant_name: tenant.name });
    } catch (err) {
      setError(err?.message || "We couldn't create the workspace. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInvite = async (e) => {
    e.preventDefault();
    setError("");
    const token = extractToken(inviteInput);
    if (!token) {
      setError("Paste your invitation link or code.");
      return;
    }
    setBusy(true);
    try {
      await call((t) => acceptInvitation(t, token));
      setMode(null);
      setInviteInput("");
      await loadMemberships(); // an accepted invite may be active or still pending approval
    } catch (err) {
      setError(
        err?.status === 403 || err?.status === 404
          ? "This invitation isn't valid for your account, or it has expired."
          : err?.message || "We couldn't accept the invitation. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const headings = {
    loading: ["Signing you in", "Finding your workspaces…"],
    opening: ["Opening your workspace", undefined],
    setup: ["Finish setting up your account", undefined],
    welcome: ["Welcome to DIYPREFAB", "You're not part of a workspace yet."],
    choose: ["Choose a workspace", "You have access to more than one."],
    pending: ["Waiting on approval", undefined],
    error: ["Something went wrong", undefined],
  };

  return (
    <div>
      <FormHeader title={headings[stage][0]} subtitle={headings[stage][1]} />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={stage} variants={viewVariants} initial="hidden" animate="show" exit="exit" className="tw-space-y-4">
          {(stage === "loading" || stage === "opening") && <Spinner />}

          {/* ---------- Limited -> Account setup ---------- */}
          {stage === "setup" && (
            <>
              <IconBadge icon={UserCog} tone="tw-bg-amber-50 tw-text-amber-500" />
              <motion.p variants={fadeUp} className="tw-text-center tw-text-sm tw-leading-relaxed tw-text-slate-600">
                Your account hasn't finished setup, so it can't open a workspace yet. Once setup is complete you'll be able to continue.
              </motion.p>
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>
              <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-1 tw-gap-3 sm:tw-grid-cols-2">
                <PrimaryButton type="button" icon={RefreshCw} loading={busy} loadingText="Checking…" onClick={recheckAccess}>
                  Check again
                </PrimaryButton>
                <GhostButton type="button" icon={ArrowLeft} onClick={signOut}>
                  Back to sign in
                </GhostButton>
              </motion.div>
            </>
          )}

          {/* ---------- None -> Welcome -> Create workspace or open invitation ---------- */}
          {stage === "welcome" && (
            <>
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>

              {mode === null && (
                <motion.div variants={fadeUp} className="tw-space-y-3">
                  <PrimaryButton type="button" icon={Plus} onClick={() => { setError(""); setMode("create"); }}>
                    Create a workspace
                  </PrimaryButton>
                  <GhostButton type="button" icon={MailOpen} onClick={() => { setError(""); setMode("invite"); }}>
                    Open an invitation
                  </GhostButton>
                </motion.div>
              )}

              {mode === "create" && (
                <form onSubmit={handleCreate} noValidate className="tw-space-y-4">
                  <motion.div variants={fadeUp}>
                    <AuthField
                      id="workspaceName"
                      icon={Building2}
                      name="workspace_name"
                      label="Workspace name"
                      placeholder="Your company"
                      autoFocus
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      required
                    />
                    <p className="tw-mt-1.5 tw-text-xs tw-text-slate-400">You'll be the owner of this workspace.</p>
                  </motion.div>
                  <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-[1fr_1.4fr] tw-gap-3">
                    <GhostButton type="button" icon={ArrowLeft} onClick={() => { setError(""); setMode(null); }}>
                      Back
                    </GhostButton>
                    <PrimaryButton type="submit" icon={ArrowRight} loading={busy} loadingText="Creating…">
                      Create workspace
                    </PrimaryButton>
                  </motion.div>
                </form>
              )}

              {mode === "invite" && (
                <form onSubmit={handleAcceptInvite} noValidate className="tw-space-y-4">
                  <motion.div variants={fadeUp}>
                    <AuthField
                      id="invite"
                      icon={MailOpen}
                      name="invitation"
                      label="Invitation link or code"
                      placeholder="Paste it from your invitation email"
                      autoFocus
                      value={inviteInput}
                      onChange={(e) => setInviteInput(e.target.value)}
                      required
                    />
                    <p className="tw-mt-1.5 tw-text-xs tw-text-slate-400">
                      It only works for the email address the invitation was sent to.
                    </p>
                  </motion.div>
                  <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-[1fr_1.4fr] tw-gap-3">
                    <GhostButton type="button" icon={ArrowLeft} onClick={() => { setError(""); setMode(null); }}>
                      Back
                    </GhostButton>
                    <PrimaryButton type="submit" icon={ArrowRight} loading={busy} loadingText="Checking…">
                      Accept invitation
                    </PrimaryButton>
                  </motion.div>
                </form>
              )}

              <motion.div variants={fadeUp} className="tw-text-center">
                <button type="button" onClick={signOut} className="tw-text-sm tw-font-semibold tw-text-slate-500 hover:tw-text-slate-800 hover:tw-underline">
                  Sign out
                </button>
              </motion.div>
            </>
          )}

          {/* ---------- Several usable -> Choose workspace ---------- */}
          {stage === "choose" && (
            <>
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>
              <div className="tw-space-y-2.5">
                {usable.map((m) => (
                  <motion.button
                    key={m.tenant_id}
                    variants={fadeUp}
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    disabled={!!openingId}
                    onClick={() => openWorkspace(m)}
                    className="tw-group tw-flex tw-w-full tw-items-center tw-justify-between tw-gap-3 tw-rounded-xl tw-border tw-border-slate-200 tw-bg-white tw-px-4 tw-py-3 tw-text-left hover:tw-border-[#0072ff] hover:tw-bg-blue-50/40 disabled:tw-opacity-60"
                  >
                    <span className="tw-flex tw-min-w-0 tw-items-center tw-gap-3">
                      <span className="tw-flex tw-h-9 tw-w-9 tw-flex-shrink-0 tw-items-center tw-justify-center tw-rounded-lg tw-bg-blue-50 tw-text-[#0072ff]">
                        <Building2 size={18} />
                      </span>
                      <span className="tw-min-w-0">
                        <span className="tw-block tw-truncate tw-text-sm tw-font-semibold tw-text-slate-900">
                          {m.tenant_name || "Untitled workspace"}
                        </span>
                        <span className="tw-block tw-text-xs tw-capitalize tw-text-slate-400">{m.kind}</span>
                      </span>
                    </span>
                    <ArrowRight size={17} className="tw-flex-shrink-0 tw-text-slate-300 tw-transition-all group-hover:tw-translate-x-0.5 group-hover:tw-text-[#0072ff]" />
                  </motion.button>
                ))}
              </div>
              <motion.div variants={fadeUp} className="tw-text-center">
                <button type="button" onClick={signOut} className="tw-text-sm tw-font-semibold tw-text-slate-500 hover:tw-text-slate-800 hover:tw-underline">
                  Sign out
                </button>
              </motion.div>
            </>
          )}

          {/* ---------- Pending approval -> Show approval status ---------- */}
          {stage === "pending" && (
            <>
              <IconBadge icon={Clock} tone="tw-bg-amber-50 tw-text-amber-500" />
              <motion.p variants={fadeUp} className="tw-text-center tw-text-sm tw-leading-relaxed tw-text-slate-600">
                You can't open a workspace until an admin there approves your access.
              </motion.p>
              <div className="tw-space-y-2.5">
                {blocked.map((m) => {
                  const info = statusInfo(m);
                  return (
                    <motion.div
                      key={m.tenant_id}
                      variants={fadeUp}
                      className="tw-flex tw-items-center tw-justify-between tw-gap-3 tw-rounded-xl tw-border tw-border-slate-200 tw-bg-white tw-px-4 tw-py-3"
                    >
                      <span className="tw-min-w-0 tw-truncate tw-text-sm tw-font-semibold tw-text-slate-900">
                        {m.tenant_name || "Untitled workspace"}
                      </span>
                      <span className={`tw-flex-shrink-0 tw-rounded-full tw-px-2.5 tw-py-1 tw-text-xs tw-font-semibold ${info.tone}`}>
                        {info.label}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>
              <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-1 tw-gap-3 sm:tw-grid-cols-2">
                <PrimaryButton type="button" icon={RefreshCw} onClick={loadMemberships}>
                  Check again
                </PrimaryButton>
                <GhostButton type="button" icon={ArrowLeft} onClick={signOut}>
                  Sign out
                </GhostButton>
              </motion.div>
            </>
          )}

          {/* ---------- Couldn't load ---------- */}
          {stage === "error" && (
            <>
              <IconBadge icon={ShieldAlert} tone="tw-bg-rose-50 tw-text-rose-500" />
              <motion.div variants={fadeUp}>
                <AuthAlert message={error} />
              </motion.div>
              <motion.div variants={fadeUp} className="tw-grid tw-grid-cols-1 tw-gap-3 sm:tw-grid-cols-2">
                <PrimaryButton type="button" icon={RefreshCw} onClick={loadMemberships}>
                  Try again
                </PrimaryButton>
                <GhostButton type="button" icon={ArrowLeft} onClick={signOut}>
                  Back to sign in
                </GhostButton>
              </motion.div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default PostLogin;
