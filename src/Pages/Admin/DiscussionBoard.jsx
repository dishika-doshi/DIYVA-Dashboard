import { useCallback, useEffect, useRef, useState } from "react";
import { useRecoilValue } from "recoil";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, Loader2, Lock, MessagesSquare, Paperclip, Reply, Send, X } from "lucide-react";
import { ErrorState, Panel, fullName } from "../../Components/Admin/AdminUI";
import { Avatar, EmptyState } from "../../Components/Shared/ListUI";
import { getDepartmentChats, sendMessage } from "../../Services/chatApi";
import { userIdState } from "../../State/User";
import { dateTime, plural } from "../../Utils/adminFormat";

const PAGE_SIZE = 20;
const REFRESH_MS = 20000;
const MAX_FILE_MB = 25;
const token = () => localStorage.getItem("token");
const byTime = (a, b) => new Date(a.timestamp) - new Date(b.timestamp);
const merge = (old, incoming) => [...new Map([...old, ...incoming].map((m) => [m.message_id, m])).values()].sort(byTime);

/** Splits "@First Last" mentions of project members out of a message so they can be highlighted. */
function withMentions(text, names) {
  if (!text || !names.length) return text;
  const pattern = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")}))`, "g");
  return text.split(pattern).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

export default function DiscussionBoard({ projectId, departmentId, people, canPost }) {
  const userId = useRecoilValue(userIdState);
  const [messages, setMessages] = useState([]);
  const [state, setState] = useState({ loading: true, error: "" });
  const [page, setPage] = useState(1);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [sending, setSending] = useState(false);
  const log = useRef(null);
  const input = useRef(null);
  const picker = useRef(null);
  const stick = useRef(true); // follow new messages only while the reader is at the bottom

  const load = useCallback(async () => {
    try {
      const rows = (await getDepartmentChats(projectId, departmentId, token(), 1)) || [];
      setMessages(rows.slice().sort(byTime));
      setHasOlder(rows.length === PAGE_SIZE);
      setPage(1);
      setState({ loading: false, error: "" });
    } catch (e) {
      setState({ loading: false, error: e.message });
    }
  }, [projectId, departmentId]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (state.loading || state.error) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      getDepartmentChats(projectId, departmentId, token(), 1).then((rows) => setMessages((m) => merge(m, rows || []))).catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [state, projectId, departmentId]);

  const last = messages.at(-1)?.message_id;
  useEffect(() => {
    if (stick.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last]);

  const older = async () => {
    setLoadingOlder(true);
    const box = log.current;
    const height = box.scrollHeight;
    try {
      const rows = (await getDepartmentChats(projectId, departmentId, token(), page + 1)) || [];
      setMessages((m) => merge(m, rows));
      setHasOlder(rows.length === PAGE_SIZE);
      setPage(page + 1);
      requestAnimationFrame(() => { box.scrollTop += box.scrollHeight - height; });
    } catch { /* the service already showed the message */ } finally {
      setLoadingOlder(false);
    }
  };

  const chooseFile = (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    if (chosen.size > MAX_FILE_MB * 1048576) { setFileError(`Choose a file under ${MAX_FILE_MB} MB.`); return; }
    setFileError("");
    setFile(chosen);
  };

  const send = async () => {
    const content = draft.trim();
    if ((!content && !file) || sending) return;
    setSending(true);
    stick.current = true;
    try {
      const names = people.filter((p) => content.includes(`@${fullName(p)}`)).map((p) => p.user_id);
      const saved = await sendMessage({
        project_id: projectId, sender_id: userId, sender_dept_id: departmentId, recipient_dept_id: departmentId, content,
        content_type: file ? "file" : "text", message_type: replyTo ? "reply" : "message", is_partner_message: false,
        reply_to_message_id: replyTo?.message_id || null, tags: names,
      }, token(), file);
      setMessages((m) => merge(m, [saved]));
      setDraft(""); setFile(null); setReplyTo(null);
    } catch { /* the service already showed the message; the draft stays */ } finally {
      setSending(false);
      input.current?.focus();
    }
  };

  // Typing "@pri" at the end of the draft offers matching people.
  const query = /(?:^|\s)@([^\s@]*)$/.exec(draft)?.[1];
  const suggestions = query === undefined ? [] : people.filter((p) => fullName(p).toLowerCase().includes(query.toLowerCase())).slice(0, 5);
  const mention = (person) => {
    setDraft((d) => `${d.slice(0, d.length - query.length)}${fullName(person)} `);
    input.current?.focus();
  };
  const names = people.map(fullName);
  const find = (id) => messages.find((m) => m.message_id === id);

  return (
    <Panel flush index={2} title="Discussion board" text={state.loading ? "Loading messages" : plural(messages.length, "message")} action={!canPost && <span className="dx-chip dx-chip-muted"><Lock size={12} /> Read only</span>}>
      <div className="ad-chat">
        <div ref={log} className="ad-chat-log dx-scroll" role="log" aria-label="Messages" tabIndex={0} onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; }}>
          {state.loading && [60, 45, 70].map((w, i) => <div key={i} className="ad-skel" style={{ height: 52, width: `${w}%`, flexShrink: 0, alignSelf: i % 2 ? "flex-end" : "flex-start" }} />)}
          {state.error && <ErrorState title="Messages didn't load" message={state.error} onRetry={load} />}
          {!state.loading && !state.error && !messages.length && <EmptyState icon={MessagesSquare} title="No messages yet" text={canPost ? "Start the discussion for this department." : "Messages from the team appear here."} />}
          {hasOlder && <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" style={{ alignSelf: "center", flexShrink: 0 }} disabled={loadingOlder} onClick={older}>{loadingOlder && <Loader2 size={14} className="dx-spin" />} Load older messages</button>}
          <AnimatePresence initial={false}>
            {messages.map((m) => {
              const mine = m.sender_id === userId;
              const quoted = m.reply_to_message_id && find(m.reply_to_message_id);
              const FileTag = m.media_url ? "a" : "span";
              return (
                <motion.div key={m.message_id} className={`ad-msg${mine ? " mine" : ""}`} initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
                  {!mine && <Avatar name={m.sender_name || "?"} size={32} rounded="tw-rounded-full" />}
                  <div style={{ minWidth: 0 }}>
                    <div className="ad-bubble">
                      {quoted && <span className="ad-quote"><b>{quoted.sender_name}</b> {quoted.content || quoted.file_metadata?.filename}</span>}
                      {withMentions(m.content, names)}
                      {m.file_metadata && <FileTag className="ad-row" style={{ marginTop: m.content ? 6 : 0, fontWeight: 700 }} {...(m.media_url && { href: m.media_url, target: "_blank", rel: "noreferrer" })}><FileText size={16} style={{ flexShrink: 0 }} />{m.file_metadata.filename}</FileTag>}
                    </div>
                    <div className="ad-msg-meta">
                      <span>{mine ? "You" : m.sender_name} · {dateTime(m.timestamp)}</span>
                      {canPost && <button type="button" onClick={() => { setReplyTo(m); input.current?.focus(); }}>Reply</button>}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {canPost && (
          <form className="ad-compose" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <AnimatePresence initial={false}>
              {suggestions.length > 0 && (
                <motion.div key="people" className="ad-tags" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden", paddingBottom: 8 }}>
                  {suggestions.map((p) => <button key={p.user_id} type="button" className="dx-chip" onClick={() => mention(p)}>@{fullName(p)}</button>)}
                </motion.div>
              )}
              {(replyTo || file || fileError) && (
                <motion.div key="extras" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden", fontSize: 13, color: "var(--text-2)" }}>
                  {replyTo && <div className="ad-row" style={{ paddingBottom: 8 }}><Reply size={15} /><span className="ad-ellipsis" style={{ flex: 1 }}>Replying to <b>{replyTo.sender_name}</b>: {replyTo.content}</span><button type="button" className="ad-icon-btn" style={{ width: 28, height: 28 }} aria-label="Cancel reply" onClick={() => setReplyTo(null)}><X size={15} /></button></div>}
                  {file && <div className="ad-row" style={{ paddingBottom: 8 }}><Paperclip size={15} /><span className="ad-ellipsis" style={{ flex: 1 }}>{file.name}</span><button type="button" className="ad-icon-btn" style={{ width: 28, height: 28 }} aria-label="Remove file" onClick={() => setFile(null)}><X size={15} /></button></div>}
                  {fileError && <p role="alert" className="ad-field-error" style={{ margin: "0 0 8px" }}>{fileError}</p>}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="ad-compose-row">
              <input ref={picker} type="file" hidden onChange={chooseFile} />
              <button type="button" className="ad-icon-btn" style={{ height: 44 }} aria-label="Attach a file" title="Attach a file" onClick={() => picker.current.click()}><Paperclip size={18} /></button>
              <textarea
                ref={input} rows={1} className="dx-input" aria-label="Message" placeholder="Write a message, @ to mention" value={draft} onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
              />
              <button type="submit" className="dx-btn dx-btn-primary" style={{ height: 44, width: 46, padding: 0, flexShrink: 0 }} disabled={sending || (!draft.trim() && !file)} aria-label="Send message">{sending ? <Loader2 size={17} className="dx-spin" /> : <Send size={17} />}</button>
            </div>
          </form>
        )}
      </div>
    </Panel>
  );
}
