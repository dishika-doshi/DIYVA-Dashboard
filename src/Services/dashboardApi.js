import { api } from "./adminClient";

/** { departments: [{count}], platform_employees, projects: { total_count }, partner_companies } */
export const getDashboard = async () => (await api("/dashboard/get-dashboard")).dashboard;
