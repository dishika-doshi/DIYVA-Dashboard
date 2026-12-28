import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Newspaper } from "lucide-react";
import { ErrorState, Nothing, Panel, Person, Select, rise } from "../../Components/Admin/AdminUI";
import { LeadDrawer, LeadStatusSelect, LeadToolbar, StatusPills, webLink } from "../../Components/Admin/LeadParts";
import Pagination from "../../Components/Shared/Pagination";
import { usePagedList } from "../../hooks/useAdminData";
import { listLeads } from "../../Services/leadsApi";
import { timeAgo } from "../../Utils/adminFormat";

function ArticleLink({ lead }) {
  const url = webLink(lead.article_url);
  const title = lead.article_title || "Unknown article";
  return url
    ? <a className="ld-article" href={url} target="_blank" rel="noopener noreferrer"><Newspaper size={15} /><span>{title}</span><ArrowUpRight size={14} /></a>
    : <span className="ld-article"><Newspaper size={15} /><span>{title}</span></span>;
}

export default function LeadsBlogQuery({ summary, onChanged }) {
  const [status, setStatus] = useState("");
  const [article, setArticle] = useState("");
  const [open, setOpen] = useState(null);
  const list = usePagedList((q) => listLeads({ ...q, source: "blog_query", status, article }), [status, article]);

  const refresh = () => { list.reload(); onChanged(); };
  const changed = (lead) => { setOpen((o) => (o?.lead_id === lead.lead_id ? lead : o)); refresh(); };
  const { rows, loading, error, paging } = list;

  return (
    <>
      <LeadToolbar source="blog_query" summary={summary} list={list} onRefresh={refresh} placeholder="Search name, question or article">
        <Select className="ld-article-pick" aria-label="Article" value={article} onChange={(e) => setArticle(e.target.value)}>
          <option value="">All articles</option>
          {(list.data?.articles || []).map((title) => <option key={title} value={title}>{title}</option>)}
        </Select>
      </LeadToolbar>
      <StatusPills value={status} onChange={setStatus} counts={list.data?.counts} />

      <div className="fit-scroll">
      {error && rows.length > 0 && <p role="alert" className="ad-field-error" style={{ margin: 0 }}>{error}</p>}
      {rows.length > 0 ? (
        <div className={`ld-questions${loading ? " ad-table-busy" : ""}`} aria-busy={loading}>
          {rows.map((l, i) => (
            <motion.article key={l.lead_id} {...rise(i)} className="ld-question">
              <ArticleLink lead={l} />
              <button type="button" className="ld-quote" aria-label={`Open the question from ${l.name}`} onClick={() => setOpen(l)}><span>{l.message}</span></button>
              <div className="ld-question-foot">
                <Person name={l.name || "Unknown"} sub={timeAgo(l.created_at)} size={34} />
                <LeadStatusSelect lead={l} onChanged={changed} />
              </div>
            </motion.article>
          ))}
        </div>
      ) : loading ? (
        <div className="ld-questions" aria-busy="true" aria-label="Loading">{Array.from({ length: 6 }, (_, i) => <div key={i} className="ad-skel" style={{ height: 214, borderRadius: 22 }} />)}</div>
      ) : (
        <Panel flush>
          {error ? <ErrorState message={error} onRetry={list.reload} />
            : <Nothing icon={Newspaper} searching={Boolean(list.term || status || article)} onClear={() => { list.setSearch(""); setStatus(""); setArticle(""); }} title="No blog queries yet" text="Questions readers ask under your articles appear here." />}
        </Panel>
      )}
      </div>
      {rows.length > 0 && (
        <div className="ld-paging">
          <Pagination currentPage={list.page} totalPages={paging.pages} onPageChange={list.setPage} itemsPerPage={list.limit} onItemsPerPageChange={list.setLimit} totalItems={paging.total} showing={paging.showing} />
        </div>
      )}
      <LeadDrawer
        lead={open} onClose={() => setOpen(null)} onChanged={changed} icon={Newspaper}
        subject={(l) => `Re: ${l.article_title || "Your question"}`} heading={() => "Question"}
        facts={(l) => [["Article", <ArticleLink key="a" lead={l} />], ["Email", l.email], ["Phone", l.phone]]}
      />
    </>
  );
}
