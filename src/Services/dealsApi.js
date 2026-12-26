import { api, readPaging } from "./adminClient";
import { PIPELINES } from "../Utils/constant";

export const WON_STAGES = ["1644151544", "1746525912"];
export const LOST_STAGES = ["1644151545", "1746525913"];

export const pipelineOf = (deal) => PIPELINES.find((p) => p.id === deal?.pipeline_id) || PIPELINES[0];
export const stageOf = (deal) => pipelineOf(deal).stages.find((s) => s.id === deal?.deal_stage_id);
export const stageLabel = (deal) => stageOf(deal)?.label || deal?.deal_stage_label || "Unknown stage";
export const dealOutcome = (deal) =>
  WON_STAGES.includes(deal?.deal_stage_id) ? "won" : LOST_STAGES.includes(deal?.deal_stage_id) ? "lost" : "open";
export const dealLocation = (deal) => {
  const l = deal?.deal_location;
  if (!l) return "";
  const place = [l.address, l.city, l.state].filter(Boolean).join(", ");
  return l.pincode ? `${place} - ${l.pincode}` : place;
};

export async function listDeals({ page = 1, limit = 25, search = "" } = {}) {
  const data = await api("/deals/get-all-deals", { query: { page, limit, search } });
  const rows = (data.data || []).map((d) => ({ ...d, common_deals: data.commons?.[d.project_id]?.no_of_deals || 0 }));
  return { rows, paging: readPaging(data.meta, { page, limit, rows }) };
}

export async function listCompanyDeals(companyId, { page = 1, limit = 10 } = {}) {
  const data = await api(`/deals/get-all-deals-company/${companyId}`, { query: { page, limit } });
  const rows = data.data || [];
  return { rows, paging: readPaging(data.pagination, { page, limit, rows }) };
}

export const getDeal = async (id) => (await api(`/deals/get-all-deals/${id}`)).data;
export const getDealAudits = async (id) => (await api(`/deals/deal/${id}/audits`)).data || [];
export const updateDealStage = (id, deal_stage_id) =>
  api(`/deals/update-deal-stage/${id}`, { method: "PATCH", body: { deal_stage_id } });
export const updateDeal = (id, changes) => api(`/deals/update-deal/${id}`, { method: "PATCH", body: changes });

/** Creates the project and its deal in one call. */
export const createDeal = (form, contactId) =>
  api("/project/create-with-deal", {
    method: "POST",
    body: {
      project_name: form.name.trim(),
      client_company_name: form.company.trim(),
      location: {
        address: form.address.trim(),
        pincode: form.pincode.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
      },
      deal_pipeline_id: "default",
      contact_ids: String(contactId),
      acknowledgement: true,
      ...(form.amount && { deal_actual_cost: Number(form.amount) }),
      ...(form.closingDate && { close_date: form.closingDate }),
      ...(form.notes.trim() && { notes: form.notes.trim() }),
    },
  });
