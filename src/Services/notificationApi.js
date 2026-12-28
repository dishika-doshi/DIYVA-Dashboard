import { api } from "./adminClient";

export const listNotifications = async () => (await api("/notifications")).notifications || [];
export const markNotificationRead = (id) => api(`/notifications/${id}/read`, { method: "PUT" });
export const markAllNotificationsRead = () => api("/notifications/read-all", { method: "PUT" });
export const deleteNotification = (id) => api(`/notifications/${id}`, { method: "DELETE" });

/** The screen a notification is about, or null. */
export function notificationTarget(n, base) {
  if (n.project_id && !(base && n.deal_id)) {
    const project = `${base}/projects/${n.project_id}`;
    if (!n.department_id) return project;
    return `${project}/departments/${n.department_id}${n.stage_id ? `/steps/${n.stage_id}` : ""}`;
  }
  if (!base) return null; // the engineering dashboard has project screens only
  if (n.deal_id) return `${base}/deals/${n.deal_id}`;
  if (/grievance/.test(n.type || "")) return `${base}/grievance`;
  if (/contact/.test(n.type || "")) return `${base}/contacts`;
  if (/partner|company/.test(n.type || "")) return `${base}/partnership`;
  return null;
}
