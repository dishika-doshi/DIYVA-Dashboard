import { beforeEach, describe, expect, it } from "vitest";
import { getDb, handleMockRequest, resetMockDb } from "./mockServer";

describe("engineering mock data", () => {
  beforeEach(() => resetMockDb());

  it("returns searchable seeded projects with pagination metadata", () => {
    const result = handleMockRequest({
      method: "GET",
      path: "/project/get-projects",
      query: { search: "Pune", page: "1", limit: "10" },
    });

    expect(result.status).toBe(200);
    expect(result.body.data).toHaveLength(1);
    expect(result.body.data[0].project_name).toContain("Pune");
    expect(result.body.meta.total_count).toBe(1);
  });

  it("supports extraction and calculation screens from the same project fixtures", () => {
    const projectId = "prj-1002-pune";
    const projects = handleMockRequest({ method: "GET", path: "/project/get-projects" });
    const project = projects.body.data.find((item) => item.project_id === projectId);
    expect(project).toBeDefined();

    const documents = handleMockRequest({
      method: "GET",
      path: `/project/${projectId}/processed-docs`,
    });
    const process = documents.body.data[0];
    expect(process.version_list[0].status).toBe("approved");

    const windRuns = handleMockRequest({
      method: "GET",
      path: `/boq/calculation/process/${process.process_id}`,
    });
    const completedWindRun = windRuns.body.data.find((run) => run.status === "completed");
    expect(completedWindRun).toBeDefined();

    const design = handleMockRequest({
      method: "POST",
      path: "/boq/calculate-purlin-girt-design",
      body: { project_id: projectId, process_id: process.process_id, run_id: completedWindRun.run_id },
    });
    expect(design.body.data.design_run_id).toBeTruthy();

    const detail = handleMockRequest({
      method: "GET",
      path: `/boq/purlin-girt-design/${design.body.data.design_run_id}`,
    });
    expect(detail.body.data.members.length).toBeGreaterThan(0);
    expect(detail.body.data.all_members_pass).toBe(true);
  });

  it("supports uploading, processing, reviewing, and approving a document", () => {
    const projectId = "prj-1004-nashik";
    const upload = handleMockRequest({
      method: "POST",
      path: "/project/upload-initial-project-file",
      form: {
        get: () => projectId,
        getAll: () => [{ name: "Revised_QRF.xlsx", size: 524288 }],
      },
    });
    const uploadedFileId = upload.body.successful_uploads[0].file_id;

    const started = handleMockRequest({
      method: "POST",
      path: `/project/process-files/${projectId}`,
      body: { file_id: [uploadedFileId], process_type: "qrf" },
    });
    const processId = started.body.process_id;
    expect(started.body.success).toBe(true);

    const process = getDb().processes.find((item) => item.process_id === processId);
    process.version_list[0]._ready_at = Date.now() - 1;
    const extracted = handleMockRequest({
      method: "GET",
      path: `/project/${projectId}/processed-docs`,
    });
    expect(extracted.body.data.find((item) => item.process_id === processId).version_list[0].status)
      .toBe("pending_verification");

    const approved = handleMockRequest({
      method: "POST",
      path: `/project/approve-process-file/${projectId}/${processId}`,
    });
    expect(approved.body.success).toBe(true);
    expect(process.version_list[0].status).toBe("approved");
  });

  it("serves departments without contacting an API", () => {
    const result = handleMockRequest({
      method: "GET",
      path: "/dept/get-departments",
      query: { status: "active" },
    });

    expect(Array.isArray(result.body)).toBe(true);
    expect(result.body.some((department) => department.dept_name === "Engineering Design")).toBe(true);
  });
});
