import { api, readPaging } from "./adminClient";

/** type: "partner" | "customer" */
export async function getCompanyCounters(type) {
  const { data } = await api("/company/get-company-counter-dashboard", { query: { company_type: type } });
  return {
    total: data?.total_companies || 0,
    verified: data?.verified_companies || 0,
    pending: data?.pending_companies || 0,
    active: (type === "partner" ? data?.active_partners : data?.active_customers) || 0,
    commission: data?.commission_disbursed || 0,
  };
}

/** status: "all" | "active" | "verified" | "pending" | "suspended" */
export async function listCompanies(type, { page = 1, limit = 10, search = "", status = "all" } = {}) {
  const query = { company_type: type, page, limit, search };
  const data = status === "active"
    ? await api("/users/active-company-list", { query })
    : await api("/company/get-all-company", { query: { ...query, account_status: status === "all" ? "" : status } });
  const rows = data.data || [];
  return { rows, paging: readPaging(data.pagination, { page, limit, rows }) };
}

export async function listCompanyMembers(companyId) {
  const data = await api(`/users/get-all-company-members/${companyId}`);
  return Array.isArray(data) ? data : data?.data || [];
}

export const approveCompany = (company_id) => api("/saas/approve-partner", { method: "POST", body: { company_id } });
