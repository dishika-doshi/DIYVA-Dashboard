import { api, readPaging } from "./adminClient";

export async function listContacts({ page = 1, limit = 25, search = "" } = {}) {
  const data = await api("/contact/get-all-contacts", { query: { page, limit, search } });
  const rows = data.contacts || [];
  return { rows, paging: readPaging(data.pagination, { page, limit, rows }) };
}

/** Employees of partner companies (the "Partner" tab). */
export async function listPartnerContacts({ page = 1, limit = 25, search = "" } = {}) {
  const data = await api("/users/get-all-employee-partner", { query: { page, limit, search } });
  const rows = data.users || [];
  return { rows, paging: readPaging(data.pagination, { page, limit, rows }) };
}

export const listCompanyContacts = async () => (await api("/contact/get-company-contacts")).contacts || [];

/** Resolves with the contact. An email or phone that is already saved comes back as a 409 error. */
export const addContact = async (contact) =>
  (await api("/contact/add-contact", { method: "POST", body: contact })).result;
export const updateContact = (id, contact) => api(`/contact/update-contact/${id}`, { method: "PATCH", body: contact });
export const deleteContact = (id) => api(`/contact/delete-contact/${id}`, { method: "DELETE" });
export const verifyContact = (id) => api(`/contact/verify-contact-manual/${id}`, { method: "PUT", body: {} });
