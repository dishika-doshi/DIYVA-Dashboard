import { api } from "./adminClient";

export const listEmployees = async () => (await api("/users/get-users-company-by-id")).users || [];
export const addEmployee = (employee) => api("/users/add-user", { method: "POST", body: employee });
export const updateEmployee = (id, changes) => api(`/users/update-user/${id}`, { method: "PATCH", body: changes });
export const deleteEmployee = (id) => api(`/users/delete-user/${id}`, { method: "DELETE" });

const label = (field) => field.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());

/** Account changes, each with a flat list of { field, label, before, after }. */
export async function listEmployeeAudits() {
  const data = await api("/user-audits/get-audits");
  return (data.data?.audit_data || []).map((item, index) => {
    const before = item.old_values || {};
    const after = item.new_values || {};
    const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    return {
      id: item.audit_id || item._id || `${item.created_at}-${index}`,
      at: item.created_at,
      action: String(item.change_type || "update").toLowerCase(),
      target: item.target_username || "Unknown user",
      actor: item.performed_by_username || "System",
      actorRole: item.performed_by_role || "",
      summary: item.changes_summary || item.action_description || "",
      changes: fields
        .filter((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]))
        .map((f) => ({ field: f, label: label(f), before: before[f], after: after[f] })),
    };
  });
}
