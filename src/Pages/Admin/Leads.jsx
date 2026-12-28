import { Navigate, useParams } from "react-router-dom";
import { UserRoundSearch } from "lucide-react";
import { PageHead } from "../../Components/Admin/AdminUI";
import { LEAD_SOURCES } from "../../Components/Admin/LeadParts";
import { useAsync } from "../../hooks/useAdminData";
import { getLeadSummary } from "../../Services/leadsApi";
import LeadsContactForm from "./LeadsContactForm";
import LeadsBlogQuery from "./LeadsBlogQuery";
import LeadsWhatsapp from "./LeadsWhatsapp";

const PAGES = { contact_form: LeadsContactForm, blog_query: LeadsBlogQuery, whatsapp: LeadsWhatsapp };

export default function Leads() {
  const { source: slug } = useParams();
  const summary = useAsync(getLeadSummary, []); // only the "new" counts in the dropdown; the pages work without it
  const source = LEAD_SOURCES.find((s) => s.slug === slug);
  if (!source) return <Navigate to={`/admin/leads/${LEAD_SOURCES[0].slug}`} replace />;
  const Page = PAGES[source.id];
  return (
    <div className="ad-page fit-page">
      <PageHead icon={UserRoundSearch} title="Leads" text={source.text} />
      <Page key={source.id} summary={summary.data} onChanged={summary.reload} />
    </div>
  );
}
