import { api, readPaging } from "./adminClient";

export async function listProjects({ page = 1, limit = 25, search = "" } = {}) {
  const { data, meta } = await api("/project/get-projects", { query: { page, limit, search } });
  const rows = data || [];
  return { rows, paging: readPaging(meta, { page, limit, rows }) };
}

export async function getProject(projectId) {
  const { data, meta } = await api(`/project/get-projects/${projectId}`);
  return { project: data, fullAccess: Boolean(meta?.has_full_access) };
}

export const addStepMember = ({ projectId, departmentId, stageId, userId }) =>
  api("/project/add-project-member", {
    method: "POST",
    body: { project_id: projectId, department_id: departmentId, stage_id: stageId, user_id: userId },
  });
export const removeStepMember = ({ projectId, departmentId, stageId, userId }) =>
  api("/project/unassign-project-member", {
    method: "POST",
    body: { project_id: projectId, department_id: departmentId, stage_id: stageId, user_id: userId, delete_level: "stage" },
  });

/** Files of every company on the project: the answer is { [projectId]: { [companyId]: files } }. */
export async function listStepFiles(projectId) {
  const { data } = await api(`/project/${projectId}/companies`);
  return Object.values(Object.values(data || {})[0] || {}).flat().filter((f) => f?.file_id);
}

/*
 * PROPOSED ENDPOINTS. The original application kept step status, tasks and comments in the browser
 * only, so the backend has no routes for them yet. The local mock implements the ones below
 * (src/Mock/adminMock.js); the backend must add them, or these paths must change, before release.
 */
export const updateStep = (projectId, stageId, changes) =>
  api(`/project/update-project-stage/${projectId}/${stageId}`, { method: "PATCH", body: changes });

/** { tasks: [...], activity: [...] } */
export const getStepWork = async (projectId, stageId) =>
  (await api("/project/stage-tasks", { query: { project_id: projectId, stage_id: stageId } })).data;
export const createTask = async (projectId, stageId, task) =>
  (await api("/project/stage-tasks", { method: "POST", body: { project_id: projectId, stage_id: stageId, ...task } })).data;
export const updateTask = async (taskId, changes) =>
  (await api(`/project/stage-tasks/${taskId}`, { method: "PATCH", body: changes })).data;
export const deleteTask = (taskId) => api(`/project/stage-tasks/${taskId}`, { method: "DELETE" });
export const addStepComment = async (projectId, stageId, content) =>
  (await api("/project/stage-comments", { method: "POST", body: { project_id: projectId, stage_id: stageId, content } })).data;
