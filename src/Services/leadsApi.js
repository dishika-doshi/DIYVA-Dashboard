import { api, readPaging } from "./adminClient";

/**
 * PROPOSED ENDPOINTS. The backend has no routes for leads yet. The local mock implements these
 * (src/Mock/leadsMock.js); the backend must add them, or these paths must change, before release.
 *
 *   GET   /leads?source&status&article&search&page&limit -> { data: [lead], pagination, counts, articles }
 *   GET   /leads/summary                                 -> { data: { contact_form: { total, new }, ... } }
 *   GET   /leads/:id/messages                            -> { data: { lead, messages } }   (WhatsApp)
 *   PATCH /leads/:id  { status }                         -> { data: lead }
 *
 * lead: { lead_id, source, status, name, email, phone, company, city, message, created_at }
 *   contact_form also has: subject      blog_query: article_title, article_url
 *   whatsapp: message and created_at describe the latest message
 * message: { message_id, direction: "in" | "out", text, file_name, sent_at }
 */
export async function listLeads({ source, status, article, page = 1, limit = 25, search = "" }) {
  const data = await api("/leads", { query: { source, status, article, page, limit, search } });
  const rows = data.data || [];
  return { rows, paging: readPaging(data.pagination, { page, limit, rows }), counts: data.counts || {}, articles: data.articles || [] };
}

export const getLeadSummary = async () => (await api("/leads/summary")).data || {};
export const getLeadMessages = async (id) => (await api(`/leads/${encodeURIComponent(id)}/messages`)).data;
export const updateLeadStatus = async (id, status) =>
  (await api(`/leads/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } })).data;
