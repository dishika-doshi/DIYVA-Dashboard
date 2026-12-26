import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { format, isThisYear, isToday, isYesterday } from "date-fns";
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, FileText, MessageCircle, Phone } from "lucide-react";
import { ErrorState, Nothing, Panel } from "../../Components/Admin/AdminUI";
import { LeadStatusSelect, LeadToolbar, StatusPills, whatsappLink } from "../../Components/Admin/LeadParts";
import { Avatar, EmptyState } from "../../Components/Shared/ListUI";
import { useAsync, usePagedList } from "../../hooks/useAdminData";
import useIsNarrow from "../../hooks/useIsNarrow";
import { getLeadMessages, listLeads } from "../../Services/leadsApi";

const POLL_MS = 30000;
const dayLabel = (d) => (isToday(d) ? "Today" : isYesterday(d) ? "Yesterday" : format(d, isThisYear(d) ? "EEE, d MMM" : "d MMM yyyy"));
const listTime = (value) => { const d = new Date(value); return isToday(d) ? format(d, "h:mm a") : isYesterday(d) ? "Yesterday" : format(d, "d MMM"); };

export default function LeadsWhatsapp({ summary, onChanged }) {
  const [status, setStatus] = useState("");
  const [params, setParams] = useSearchParams();
  const narrow = useIsNarrow(900);
  const list = usePagedList((q) => listLeads({ ...q, source: "whatsapp", status }), [status]);
  const { rows, loading, error, paging } = list;

  // On wide screens the newest chat is open from the start; on phones the list comes first.
  const picked = params.get("chat") || "";
  const active = picked || (narrow ? "" : rows[0]?.lead_id || "");
  const thread = useAsync(async () => (active ? getLeadMessages(active) : null), [active]);

  const refresh = () => { list.reload(); thread.reload(); onChanged(); };
  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) latest.current(); }, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  const pick = (id) => setParams({ chat: id }, { replace: !narrow || Boolean(picked) }); // on phones Back returns to the list
  const showList = !narrow || !picked;
  const showThread = !narrow || Boolean(picked);

  return (
    <>
      {showList && <LeadToolbar source="whatsapp" summary={summary} list={list} onRefresh={refresh} placeholder="Search name, number or latest message" />}
      <Panel flush index={1} className={`ld-inbox${showList ? "" : " is-chat"}`}>
        {showList && (
          <div className="ld-chats">
            <StatusPills value={status} onChange={setStatus} counts={list.data?.counts} />
            <div className="ld-chat-list dx-scroll" aria-busy={loading}>
              {rows.map((l, i) => (
                <motion.button
                  key={l.lead_id} type="button" className="ld-chat" aria-current={l.lead_id === active || undefined} onClick={() => pick(l.lead_id)}
                  initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: Math.min(i, 10) * 0.04 }}
                >
                  <Avatar name={l.name || "?"} size={44} rounded="tw-rounded-full" />
                  <span className="ld-chat-text">
                    <span><b>{l.name || l.phone}</b><time dateTime={l.created_at}>{listTime(l.created_at)}</time></span>
                    <span><span className="ad-ellipsis">{l.message}</span>{l.status === "new" && <i className="ld-dot" role="img" aria-label="New" />}</span>
                  </span>
                </motion.button>
              ))}
              {!rows.length && loading && Array.from({ length: 6 }, (_, i) => <div key={i} className="ad-skel" style={{ height: 66, margin: "4px 0" }} />)}
              {!rows.length && !loading && (error
                ? <ErrorState message={error} onRetry={list.reload} />
                : <Nothing icon={MessageCircle} searching={Boolean(list.term || status)} onClear={() => { list.setSearch(""); setStatus(""); }} title="No chats yet" text="New WhatsApp conversations appear here." />)}
            </div>
            {paging?.pages > 1 && (
              <div className="ld-chat-paging">
                <span>{paging.showing} of {paging.total}</span>
                <button type="button" className="ad-icon-btn" aria-label="Previous page" disabled={list.page <= 1} onClick={() => list.setPage(list.page - 1)}><ChevronLeft size={18} /></button>
                <button type="button" className="ad-icon-btn" aria-label="Next page" disabled={list.page >= paging.pages} onClick={() => list.setPage(list.page + 1)}><ChevronRight size={18} /></button>
              </div>
            )}
          </div>
        )}
        {showThread && (
          active
            ? <Thread key={active} id={active} state={thread} onBack={narrow ? () => setParams({}, { replace: true }) : null} onChanged={refresh} />
            : <div className="ld-thread ld-thread--empty">{!loading && <EmptyState icon={MessageCircle} title="No chat selected" text="Choose a conversation to read it." />}</div>
        )}
      </Panel>
    </>
  );
}

function Thread({ id, state, onBack, onChanged }) {
  const log = useRef(null);
  const data = state.data?.lead?.lead_id === id ? state.data : null; // the previous chat stays in state while this one loads
  const lead = data?.lead;
  const messages = data?.messages || [];
  const count = messages.length;
  useEffect(() => { if (count && log.current) log.current.scrollTop = log.current.scrollHeight; }, [count]);

  const link = whatsappLink(lead?.phone);
  const back = onBack && <button type="button" className="ad-icon-btn" aria-label="Back to chats" onClick={onBack}><ArrowLeft size={19} /></button>;

  return (
    <section className="ld-thread" aria-label={lead ? `Chat with ${lead.name || lead.phone}` : "Chat"}>
      <header className="ld-thread-head">
        {back}
        {lead ? (
          <>
            <Avatar name={lead.name || "?"} size={42} rounded="tw-rounded-full" />
            <div className="ld-thread-who"><h2>{lead.name || lead.phone}</h2><p>{[lead.phone, lead.city].filter(Boolean).join(" · ")}</p></div>
            <LeadStatusSelect lead={lead} onChanged={onChanged} />
          </>
        ) : <div className="ad-skel" style={{ height: 42, flex: 1, maxWidth: 260, visibility: state.error ? "hidden" : undefined }} />}
      </header>
      <div ref={log} className="ld-log dx-scroll" role="log" aria-label="Messages" tabIndex={0}>
        {!data && (state.error
          ? <ErrorState title="This chat didn't load" message={state.error} onRetry={state.reload} />
          : [58, 40, 66].map((w, i) => <div key={w} className="ad-skel" style={{ height: 50, flexShrink: 0, width: `${w}%`, alignSelf: i % 2 ? "flex-end" : "flex-start" }} />))}
        {data && !count && <EmptyState icon={MessageCircle} title="No messages" text="This conversation is empty." />}
        <AnimatePresence initial>
          {messages.map((m, i) => {
            const at = new Date(m.sent_at);
            const newDay = !i || new Date(messages[i - 1].sent_at).toDateString() !== at.toDateString();
            const mine = m.direction === "out";
            return (
              <motion.div key={m.message_id} className="ld-line" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, delay: Math.min(i, 10) * 0.05 }}>
                {newDay && <span className="ld-day">{dayLabel(at)}</span>}
                <div className={`ad-msg${mine ? " mine" : ""}`}>
                  <div style={{ minWidth: 0 }}>
                    <div className="ad-bubble">
                      {m.file_name && <span className="ld-file"><FileText size={16} />{m.file_name}</span>}
                      {m.text}
                    </div>
                    <div className="ad-msg-meta"><span>{mine ? "Sent" : "Received"} {format(at, "h:mm a")}</span></div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      {link && (
        <footer className="ld-thread-foot">
          <a className="dx-btn dx-btn-primary" href={link} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Reply in WhatsApp</a>
          <a className="dx-btn dx-btn-ghost" href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}><Phone size={16} /> Call</a>
        </footer>
      )}
    </section>
  );
}
