import { api } from "./adminClient";

export const listNotifications = async () => (await api("/notifications")).notifications || [];
export const markNotificationRead = (id) => api(`/notifications/${id}/read`, { method: "PUT" });
export const markAllNotificationsRead = () => api("/notifications/read-all", { method: "PUT" });
export const deleteNotification = (id) => api(`/notifications/${id}`, { method: "DELETE" });

/** The screen a notification is about, or null. */
export function notificationTarget(n) {
  if (n.deal_id) return `/admin/deals/${n.deal_id}`;
  if (n.project_id && n.department_id && n.stage_id) return `/admin/projects/${n.project_id}/departments/${n.department_id}/steps/${n.stage_id}`;
  if (n.project_id && n.department_id) return `/admin/projects/${n.project_id}/departments/${n.department_id}`;
  if (n.project_id) return `/admin/projects/${n.project_id}`;
  if (/grievance/.test(n.type || "")) return "/admin/grievance";
  if (/contact/.test(n.type || "")) return "/admin/contacts";
  if (/partner|company/.test(n.type || "")) return "/admin/partnership";
  return null;
}
