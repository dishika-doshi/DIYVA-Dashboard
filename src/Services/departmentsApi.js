// services/departmentsApi.js
import axios from "axios";
import { backendUrl } from "../Utils/constant";
import { api } from "./adminClient";

const BASE_URL = `${backendUrl}/dept`;

// Straightforward helper to inject the Bearer token
const authAxios = () => {
  const token = localStorage.getItem("token"); // adjust to your storage
  return axios.create({
    baseURL: BASE_URL,
    headers: { Authorization: `Bearer ${token}` },
  });
};

export const getDepartments = (status = "active") =>
  status === "archived"
    ? authAxios().get("/get-departments?status=archived")
    : authAxios().get("/get-departments"); // GET

export const createDepartment = (department) => api("/dept/create-department", { method: "POST", body: department });
export const updateDepartment = (id, changes) => api(`/dept/update-department/${id}`, { method: "PATCH", body: changes });
export const listDepartmentAudits = async () => (await api("/dept/dept-audits/recent")).data || [];

/** { dept_details, stages } */
export const getDepartment = async (id) => (await api(`/dept/get-department/${id}`)).data;

export const createStage = (stage) => api("/stages/create-stage", { method: "POST", body: stage });
export const updateStage = (departmentId, stageId, changes) =>
  api(`/stages/update-stage/${departmentId}/${stageId}`, { method: "PATCH", body: changes });
export const saveStageOrder = (departmentId, stageIds) =>
  api(`/stages/shuffle-stages/${departmentId}`, {
    method: "PATCH",
    body: stageIds.map((stage_id, index) => ({ stage_id, order: index + 1 })),
  });
export const listStageAudits = async (departmentId) => (await api(`/stages/stage-audits/${departmentId}`)).data || [];
