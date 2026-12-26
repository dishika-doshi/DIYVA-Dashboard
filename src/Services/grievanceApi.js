import { api } from "./adminClient";

export async function listGrievances(companyId) {
  const data = await api("/grievances/", { query: { company_id: companyId } });
  const rows = Array.isArray(data) ? data : data?.data || [];
  return [...rows].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
}

export const createGrievance = (grievance) => api("/grievances/", { method: "POST", body: grievance });
/** changes: { status, assigned_to, note } */
export const updateGrievance = (id, changes) => api(`/grievances/${id}`, { method: "PUT", body: changes });
