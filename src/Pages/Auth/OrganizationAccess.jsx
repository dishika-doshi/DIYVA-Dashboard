// Everything between "User logs in" and the app (route: /auth/continue).
//
//   load profile + memberships
//     -> choose: create an organization   -> created (you are the owner) -> select
//                accept an invitation     -> joined (type and roles)     -> select
//                select an existing one
//     -> verifying: the Auth Service checks membership and permissions
//          -> granted: the main app opens    -> denied: choose another organization
//
// The steps people navigate between live in ?step= so the browser's Back button works.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight, Building2, Check, Crown, Layers, Link2, MailOpen, Plus, RefreshCw, Search, ShieldAlert, ShieldCheck, UserCog, UserRound, Users,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  acceptInvitation, createOrganization, getMe, getMemberships, inviteMember, listRoles, selectOrganization,
} from "../../Services/authApi";
import {
  claimLocalData, clearCredentials, clearInvitation, currentOrganization, getAccessToken, hasFullAccess, openOrganization,
  readInvitation, renewSession, withAccessToken,
} from "../../Services/authSession";
import { KIND_LABELS, blockedReason, extractToken, isUsable, splitName } from "../../Services/organizationAccess";
import { endSession } from "../../Services/session";
import OnboardingLayout from "../../Layouts/OnboardingLayout";
import {
  BackLink, Badge, Button, Callout, Card, Facts, OrgAvatar, Permissions, Steps,
} from "../../Components/Onboarding/OnboardingUI";
import { EMAIL_RE } from "../../Components/Auth/authRules";

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const orgName = (m) => m?.tenant_name || "Untitled organization";
const OwnerBadge = () => <Badge tone="accent" icon={Crown}>Owner</Badge>;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/* ---------- Choose ---------- */
function Choose({ user, memberships, go, signOut }) {
  const usable = memberships.filter(isUsable);
  const waiting = memberships.filter((m) => blockedReason(m) === "Awaiting approval").length;
  const invited = memberships.filter((m) => m.status === "invited").length;
  const current = currentOrganization().name;
  const { first_name } = splitName(user.display_name);
  return (
    <>
      <div className="ob-hero">
        <Badge>Organization access</Badge>
        <h1 className="ob-title">Welcome{first_name && `, ${first_name}`}</h1>
        <p className="ob-sub">How would you like to access an organization?</p>
      </div>
      <div className="ob-options">
        <section className="ob-card ob-option">
          <span className="ob-icon"><Plus size={22} /></span>
          <h2>Create a new organization</h2>
          <p>Set up a new workspace for your company or team. You will become its owner.</p>
          <ul>
            <li><Crown size={16} /> You become the owner</li>
            <li><Users size={16} /> Invite teammates once it&apos;s ready</li>
          </ul>
          <Button primary={!usable.length} trailing={ArrowRight} onClick={() => go("create")}>Create organization</Button>
        </section>
        <section className="ob-card ob-option">
          <div className="ob-option-head">
            <span className="ob-icon is-accent"><MailOpen size={22} /></span>
            {invited > 0 && <Badge tone="accent">{invited} pending</Badge>}
          </div>
          <h2>Accept an invitation</h2>
          <p>Join an organization you were invited to. Your membership type and roles are set by the invitation.</p>
          <ul>
            <li><Link2 size={16} /> Use the link from your invitation email</li>
            <li><UserRound size={16} /> Roles set by the inviter</li>
          </ul>
          <Button trailing={ArrowRight} onClick={() => go("invitation")}>Accept invitation</Button>
        </section>
        <section className="ob-card ob-option">
          <span className="ob-icon is-ok"><Layers size={22} /></span>
          <h2>Select an existing organization</h2>
          <p>Continue into an organization you already belong to.</p>
          <ul>
            <li><Building2 size={16} /> {usable.length ? `Member of ${plural(usable.length, "organization")}` : "No organizations yet"}</li>
            {waiting > 0 && <li><RefreshCw size={16} /> {plural(waiting, "request")} awaiting approval</li>}
            {current && <li><Link2 size={16} /> Currently open: {current}</li>}
          </ul>
          <Button primary={usable.length > 0} trailing={ArrowRight} disabled={!memberships.length} onClick={() => go("select")}>Choose organization</Button>
        </section>
      </div>
      <p className="ob-note" style={{ marginTop: 32 }}>
        Signed in as {user.display_email} · <button type="button" className="ob-link" onClick={signOut}>Not you? Sign out</button>
      </p>
    </>
  );
}

/* ---------- Create ---------- */
function Create({ go, onCreated }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setError("Enter an organization name."); return; }
    setBusy(true);
    setError("");
    try {
      await onCreated(await withAccessToken((t) => createOrganization(t, name)));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <Card>
      <BackLink onClick={() => go()} />
      <div className="ob-headrow">
        <span className="ob-icon"><Building2 size={22} /></span>
        <div><h1 className="ob-title">Create a new organization</h1><p className="ob-sub">Set up your company workspace.</p></div>
      </div>
      <form onSubmit={submit} noValidate>
        <label className="ob-field">
          <span>Organization name</span>
          <input className="ob-input" autoFocus maxLength={256} autoComplete="organization" placeholder="Your company" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} />
        </label>
        <Callout icon={Crown}><b>You will be the owner</b>Owners have full access to members, roles and settings.</Callout>
        {error && <Callout tone="bad">{error}</Callout>}
        <div className="ob-actions">
          <Button onClick={() => go()} disabled={busy}>Cancel</Button>
          <Button primary type="submit" loading={busy} trailing={ArrowRight}>{busy ? "Creating…" : "Create organization"}</Button>
        </div>
      </form>
    </Card>
  );
}

function InviteForm({ organization }) {
  const [email, setEmail] = useState("");
  const [kind, setKind] = useState("employee");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) { setResult({ tone: "bad", text: "Enter a valid email address." }); return; }
    setBusy(true);
    setResult(null);
    try {
      await withAccessToken((t) => inviteMember(t, organization.id, { email, kind }));
      setResult({ tone: "ok", text: `Invitation sent to ${email.trim()}.` });
      setEmail("");
    } catch (err) {
      setResult({ tone: "bad", text: err.status === 403 ? "The Auth Service didn't allow this invitation." : err.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate style={{ textAlign: "left" }}>
      <label className="ob-field"><span>Teammate&apos;s email</span>
        <input className="ob-input" type="email" autoFocus maxLength={320} placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <div className="ob-field" role="group" aria-label="Membership type"><span>Membership type</span>
        <div className="ob-segments">
          {Object.entries(KIND_LABELS).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>{label}</button>
          ))}
        </div>
      </div>
      {result && <Callout tone={result.tone} icon={result.tone === "ok" ? Check : undefined}>{result.text}</Callout>}
      <div className="ob-actions"><Button type="submit" loading={busy}>{busy ? "Sending…" : "Send invitation"}</Button></div>
    </form>
  );
}

/* ---------- Created / joined ---------- */
function Created({ organization, context, onContinue }) {
  const [inviting, setInviting] = useState(false);
  return (
    <Card center>
      <span className="ob-success"><Check size={22} strokeWidth={3} /></span>
      <h1 className="ob-title">{organization.name} is ready</h1>
      <p className="ob-sub">You created this organization, so you are its owner.</p>
      <Facts facts={[
        ["Organization", organization.name],
        ["Your role", <OwnerBadge key="o" />],
        ["Membership type", KIND_LABELS[context?.membership.kind]],
        ["Status", context && <Badge key="s" tone="ok">{isUsable(context.membership) ? "Active" : blockedReason(context.membership)}</Badge>],
      ]} />
      {inviting ? <InviteForm organization={organization} /> : <Permissions permissions={context?.permissions} />}
      <div className="ob-actions is-split">
        {!inviting && <Button icon={Users} onClick={() => setInviting(true)}>Invite teammates</Button>}
        <Button primary trailing={ArrowRight} onClick={onContinue}>Continue</Button>
      </div>
    </Card>
  );
}

function Joined({ membership, context, roles, onContinue }) {
  const reason = blockedReason(membership);
  return (
    <Card center>
      <OrgAvatar name={orgName(membership)} size={56} />
      <h1 className="ob-title">You joined {orgName(membership)}</h1>
      <p className="ob-sub">
        {reason ? "Your invitation was accepted. An administrator still has to approve your access." : "Your access was set up from the invitation."}
      </p>
      <Facts facts={[
        ["Membership type", <Badge key="k">{KIND_LABELS[membership.kind]}</Badge>],
        ["Roles", roles.length
          ? roles.map((r) => <Badge key={r} tone="muted">{r}</Badge>)
          : membership.role_ids.length ? `${plural(membership.role_ids.length, "role")} assigned` : "None assigned yet"],
        ["Status", <Badge key="s" tone={reason ? "accent" : "ok"}>{reason || "Active"}</Badge>],
      ]} />
      <Permissions permissions={context?.permissions} />
      <div className="ob-actions"><Button primary wide trailing={ArrowRight} onClick={onContinue}>{reason ? "Back to options" : "Continue"}</Button></div>
    </Card>
  );
}

/* ---------- Invitation ---------- */
function Invitation({ user, memberships, go, onAccepted }) {
  const [value, setValue] = useState(readInvitation);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const invited = memberships.filter((m) => m.status === "invited");
  const submit = async (e) => {
    e.preventDefault();
    const token = extractToken(value);
    if (!token) { setError("Paste the link or code from your invitation email."); return; }
    setBusy(true);
    setError("");
    try {
      const membership = await withAccessToken((t) => acceptInvitation(t, token));
      clearInvitation();
      await onAccepted(membership);
    } catch (err) {
      if (err.status >= 400 && err.status < 500 && err.status !== 401 && err.status !== 429) {
        clearInvitation();
        setError(`This invitation has expired, was already used, or was sent to an address other than ${user.display_email}.`);
      } else setError(err.message);
      setBusy(false);
    }
  };
  return (
    <Card>
      <BackLink onClick={() => go()} />
      <div className="ob-headrow">
        <span className="ob-icon is-accent"><MailOpen size={22} /></span>
        <div><h1 className="ob-title">Accept an invitation</h1><p className="ob-sub">Your membership type and roles come from the invitation.</p></div>
      </div>
      {invited.length > 0 && (
        <ul className="ob-panel">
          {invited.map((m) => (
            <li className="ob-step" key={m.tenant_id}>
              <OrgAvatar name={orgName(m)} size={36} />
              <div style={{ flex: 1 }}><b>{orgName(m)}</b><small>Open the link in this organization&apos;s invitation email</small></div>
              <Badge>{KIND_LABELS[m.kind]}</Badge>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate>
        <label className="ob-field">
          <span>Invitation link or code</span>
          <input className="ob-input" autoFocus autoComplete="off" placeholder="Paste it from your invitation email" value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} />
          <p className="ob-note">It must have been sent to {user.display_email}.</p>
        </label>
        {error && <Callout tone="bad">{error}</Callout>}
        <div className="ob-actions">
          <Button onClick={() => go()} disabled={busy}>Cancel</Button>
          <Button primary type="submit" loading={busy} icon={Check}>{busy ? "Accepting…" : "Accept invitation"}</Button>
        </div>
      </form>
    </Card>
  );
}

/* ---------- Select ---------- */
function Select({ memberships, preferredId, ownedIds, go, onOpen, onRefresh }) {
  const usable = memberships.filter(isUsable);
  const [selectedId, setSelectedId] = useState(
    () => (usable.find((m) => m.tenant_id === preferredId) || usable[0])?.tenant_id || ""
  );
  const [query, setQuery] = useState("");
  const selected = usable.find((m) => m.tenant_id === selectedId);
  const shown = memberships
    .filter((m) => m.status !== "invited" && orgName(m).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => isUsable(b) - isUsable(a));
  return (
    <Card>
      <BackLink onClick={() => go()} />
      <h1 className="ob-title">Select an organization</h1>
      <p className="ob-sub">Choose the organization you want to open. You can switch at any time from the account menu.</p>
      <div className="ob-search">
        <Search size={16} />
        <input className="ob-input" type="search" aria-label="Search organizations" placeholder="Search organizations" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <fieldset className="ob-orgs" aria-label="Organizations">
        {shown.map((m) => {
          const reason = blockedReason(m);
          return (
            <label key={m.tenant_id} className={`ob-org ${reason ? "is-blocked" : ""}`}>
              <OrgAvatar name={orgName(m)} />
              <span className="ob-org-text">
                <b>{orgName(m)}</b>
                <small>{[KIND_LABELS[m.kind], m.role_ids.length > 0 && plural(m.role_ids.length, "role")].filter(Boolean).join(" · ")}</small>
              </span>
              {reason ? <Badge tone={reason === "Awaiting approval" ? "accent" : "bad"}>{reason}</Badge> : ownedIds.includes(m.tenant_id) && <OwnerBadge />}
              <input type="radio" name="organization" disabled={Boolean(reason)} checked={selectedId === m.tenant_id} onChange={() => setSelectedId(m.tenant_id)} />
            </label>
          );
        })}
        {!shown.length && <p className="ob-note ob-center" style={{ padding: 20 }}>{query ? "No organization matches your search." : "You don't belong to an organization yet."}</p>}
      </fieldset>
      <p className="ob-note" style={{ display: "flex", gap: 8, margin: "16px 0" }}>
        <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 2 }} /> The Auth Service checks your access each time you open an organization.
      </p>
      {selected
        ? <Button primary wide trailing={ArrowRight} onClick={() => onOpen(selected)}>Open {orgName(selected)}</Button>
        : <Button wide icon={RefreshCw} onClick={onRefresh}>Check again</Button>}
    </Card>
  );
}

/* ---------- Page ---------- */
const OrganizationAccess = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const step = params.get("step") || "choose";
  const started = useRef(false);

  const [user, setUser] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [ownedIds, setOwnedIds] = useState([]);
  const [preferredId, setPreferredId] = useState(() => currentOrganization().id);
  // Transient screens that take over from ?step=: loading, error, setup, created, joined, verifying, denied
  const [screen, setScreen] = useState({ name: "loading", at: 0 });

  const go = useCallback((next) => {
    setScreen(null);
    setParams(next ? { step: next } : {});
  }, [setParams]);

  const signOut = () => { void endSession(); };

  const fail = useCallback((err, retry) => {
    if (err?.status === 401) {
      clearCredentials();
      window.location.replace("/auth/signin");
      return;
    }
    setScreen({ name: "error", message: err.message, retry });
  }, []);

  // "App loads the user's profile and memberships"
  const load = useCallback(async () => {
    setScreen({ name: "loading", at: 0 });
    try {
      const me = await withAccessToken(getMe);
      setUser(me);
      if (!hasFullAccess()) { setScreen({ name: "setup" }); return; }
      setScreen({ name: "loading", at: 1 });
      claimLocalData(me.id);
      setMemberships(await withAccessToken(getMemberships));
      setScreen(null);
      if (readInvitation()) setParams({ step: "invitation" }, { replace: true });
    } catch (err) {
      fail(err, load);
    }
  }, [fail, setParams]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (getAccessToken()) load();
    else navigate("/auth/signin", { replace: true });
  }, [load, navigate]);

  const recheckSetup = async () => {
    setScreen({ name: "setup", busy: true });
    const { token, ended, error } = await renewSession();
    if (ended) { fail({ status: 401 }); return; }
    if (token && hasFullAccess()) { load(); return; }
    setScreen({ name: "setup", message: error?.message || "Your account setup isn't finished yet." });
  };

  const contextOf = (id) => withAccessToken((t) => selectOrganization(t, id)).catch(() => null);
  // The change itself already succeeded here, so a failed reload must not look like a failure.
  const reloadMemberships = () => withAccessToken(getMemberships).then((list) => { setMemberships(list); return list; }, () => []);

  const onCreated = async (organization) => {
    const [context] = await Promise.all([contextOf(organization.id), reloadMemberships()]);
    setOwnedIds((ids) => [...ids, organization.id]);
    setPreferredId(organization.id);
    setScreen({ name: "created", organization, context });
  };

  const onAccepted = async (accepted) => {
    const list = await reloadMemberships();
    const membership = list.find((m) => m.tenant_id === accepted.tenant_id) || { ...accepted, tenant_name: "the organization" };
    const context = isUsable(membership) ? await contextOf(accepted.tenant_id) : null;
    const known = context?.permissions.includes("role.read")
      ? await withAccessToken((t) => listRoles(t, accepted.tenant_id)).catch(() => [])
      : [];
    setPreferredId(accepted.tenant_id);
    setScreen({ name: "joined", membership, context, roles: known.filter((r) => membership.role_ids.includes(r.id)).map((r) => r.name) });
  };

  // "Auth Service checks membership and permissions"
  const open = async (membership) => {
    const show = (at, context) => setScreen({ name: "verifying", membership, at, context });
    show(0);
    try {
      await withAccessToken(getMe);
      show(1);
      const context = await withAccessToken((t) => selectOrganization(t, membership.tenant_id));
      show(2, context);
      await pause(450);
      show(3, context);
      await pause(350);
      openOrganization({ id: membership.tenant_id, name: orgName(membership) });
      sessionStorage.setItem("accessGranted", context.owner ? "Owner" : KIND_LABELS[context.membership.kind]);
      window.location.assign("/"); // full load, so the app starts with this organization
    } catch (err) {
      if (err.status === 403 || err.status === 404) {
        setScreen({ name: "denied", membership });
        reloadMemberships();
      } else fail(err, () => open(membership));
    }
  };

  let view;
  if (screen?.name === "loading") {
    view = (
      <Card center width={440}>
        <div className="ob-spinner" />
        <h1 className="ob-title">Setting up your workspace</h1>
        <p className="ob-sub">Loading your profile and organization memberships…</p>
        <Steps current={screen.at} steps={[
          { title: screen.at > 0 ? "Profile loaded" : "Loading profile", detail: user?.display_name || user?.display_email || "Reading your account" },
          { title: "Fetching memberships", detail: "Looking up organizations and invitations" },
        ]} />
      </Card>
    );
  } else if (screen?.name === "verifying") {
    const { membership, context, at } = screen;
    const role = context && (context.owner ? "Owner" : KIND_LABELS[context.membership.kind]);
    view = (
      <Card center width={460}>
        <span className="ob-icon"><ShieldCheck size={24} /></span>
        <h1 className="ob-title">Verifying your access</h1>
        <p className="ob-sub">The Auth Service is checking your membership and permissions for {orgName(membership)}.</p>
        <div className="ob-progress">
          <div><span>{at === 3 ? "Access granted" : "Checking access"}</span><span>{Math.min(at + 1, 3)} of 3</span></div>
          <div className="ob-bar"><i style={{ width: `${Math.max(at, 0.3) / 3 * 100}%` }} /></div>
        </div>
        <Steps current={at} steps={[
          { title: "Session valid", detail: `Signed in as ${user.display_email}` },
          { title: "Membership confirmed", detail: role ? `${role} · Active` : "Checking your membership" },
          { title: "Roles and permissions", detail: context ? `${plural(context.permissions.length, "permission")} granted` : "Loading what you can do" },
        ]} />
      </Card>
    );
  } else if (screen?.name === "denied") {
    view = (
      <Card center width={460}>
        <span className="ob-icon is-bad"><ShieldAlert size={24} /></span>
        <h1 className="ob-title">You don&apos;t have access to this organization</h1>
        <p className="ob-sub">The Auth Service couldn&apos;t confirm an active membership. Ask an administrator there to restore your access.</p>
        <Facts facts={[
          ["Organization", orgName(screen.membership)],
          ["Membership", <Badge key="m" tone="bad">Not active</Badge>],
          ["Signed in as", user.display_email],
        ]} />
        <div className="ob-actions is-split">
          <Button onClick={signOut}>Sign out</Button>
          <Button primary onClick={() => go("select")}>Choose another</Button>
        </div>
      </Card>
    );
  } else if (screen?.name === "setup") {
    view = (
      <Card center width={460}>
        <span className="ob-icon is-accent"><UserCog size={24} /></span>
        <h1 className="ob-title">Finish setting up your account</h1>
        <p className="ob-sub">Your account setup isn&apos;t complete, so it can&apos;t open an organization yet.</p>
        {screen.message && <Callout tone="bad">{screen.message}</Callout>}
        <div className="ob-actions is-split">
          <Button onClick={signOut}>Sign out</Button>
          <Button primary icon={RefreshCw} loading={screen.busy} onClick={recheckSetup}>Check again</Button>
        </div>
      </Card>
    );
  } else if (screen?.name === "error") {
    view = (
      <Card center width={460}>
        <span className="ob-icon is-bad"><ShieldAlert size={24} /></span>
        <h1 className="ob-title">Something went wrong</h1>
        <p className="ob-sub" role="alert">{screen.message}</p>
        <div className="ob-actions is-split">
          <Button onClick={signOut}>Sign out</Button>
          <Button primary icon={RefreshCw} onClick={screen.retry}>Try again</Button>
        </div>
      </Card>
    );
  } else if (screen?.name === "created") {
    view = <Created {...screen} onContinue={() => go("select")} />;
  } else if (screen?.name === "joined") {
    view = <Joined {...screen} onContinue={() => go(isUsable(screen.membership) ? "select" : undefined)} />;
  } else if (step === "create") {
    view = <Create go={go} onCreated={onCreated} />;
  } else if (step === "invitation") {
    view = <Invitation user={user} memberships={memberships} go={go} onAccepted={onAccepted} />;
  } else if (step === "select") {
    view = <Select memberships={memberships} preferredId={preferredId} ownedIds={ownedIds} go={go} onOpen={open} onRefresh={load} />;
  } else {
    view = <Choose user={user} memberships={memberships} go={go} signOut={signOut} />;
  }

  return <OnboardingLayout user={user} onSignOut={signOut} viewKey={screen?.name || step}>{view}</OnboardingLayout>;
};

export default OrganizationAccess;
