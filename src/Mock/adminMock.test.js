import { beforeEach, describe, expect, it } from "vitest";
import { getDb, handleMockRequest, resetMockDb } from "./mockServer";

const call = (method, path, body, query) => handleMockRequest({ method, path, body, query });

describe("admin mock data", () => {
  beforeEach(() => resetMockDb());

  it("pages and searches deals", () => {
    const first = call("GET", "/deals/get-all-deals", null, { page: "1", limit: "10" }).body;
    expect(first.data).toHaveLength(10);
    expect(first.meta.total_pages).toBe(Math.ceil(first.meta.total_count / 10));
    const hit = call("GET", "/deals/get-all-deals", null, { search: "nashik" }).body;
    expect(hit.data.every((d) => JSON.stringify(d).toLowerCase().includes("nashik"))).toBe(true);
    expect(hit.data.length).toBeGreaterThan(0);
  });

  it("creates a deal with its project and logs stage changes", () => {
    const contact = getDb().admin.contacts[0];
    const created = call("POST", "/project/create-with-deal", {
      project_name: "Test shed", client_company_name: "Test Co", contact_ids: contact.contact_id, location: { city: "Pune" },
    });
    expect(created.status).toBe(201);
    const { deal_id, project_id } = created.body.data;
    expect(call("GET", `/project/get-projects/${project_id}`).body.data.stages.length).toBeGreaterThan(0);

    call("PATCH", `/deals/update-deal-stage/${deal_id}`, { deal_stage_id: "1644151544" });
    expect(call("GET", `/deals/get-all-deals/${deal_id}`).body.data.deal_status).toBe("won");
    expect(call("GET", `/deals/deal/${deal_id}/audits`).body.data[0].change_type).toBe("stage_changed");
  });

  it("runs, cancels and refuses STAAD jobs", () => {
    const submit = (name) => {
      const form = new FormData();
      form.append("qrf_file", new File(["qrf"], name));
      form.append("project_name", "Shed");
      return handleMockRequest({ method: "POST", path: "/staad/submit", form }).body.data.job_id;
    };
    const finish = (id) => { getDb().staadJobs.find((j) => j.job_id === id).created_ms -= 60000; };
    const id = submit("shed.qrf");
    expect(call("GET", `/staad/status/${id}`).body.data.status).toBe("queued");
    expect(call("GET", `/staad/download/${id}`).status).toBe(409);
    finish(id);
    expect(call("GET", `/staad/status/${id}`).body.data.status).toBe("completed");
    expect(call("GET", `/staad/download/${id}`).body.data.files).toHaveProperty("optimized_std");

    const stopped = submit("shed.qrf");
    call("POST", `/staad/cancel/${stopped}`);
    expect(call("GET", `/staad/status/${stopped}`).body.data.status).toBe("cancelled");
    const broken = submit("fail.qrf");
    finish(broken);
    expect(call("GET", `/staad/status/${broken}`).body.data.error).toBeTruthy();
    expect(call("POST", "/staad/submit").status).toBe(400);
  });

  it("refuses a contact with an email that is already saved", () => {
    const { email } = getDb().admin.contacts[0];
    expect(call("POST", "/contact/add-contact", { first_name: "A", last_name: "B", email, phone_number: [] }).status).toBe(409);
  });

  it("records employee role changes and keeps the signed-in account", () => {
    call("PATCH", "/users/update-user/u-priya", { role: "admin" });
    expect(call("GET", "/user-audits/get-audits").body.data.audit_data[0].change_type).toBe("role_change");
    expect(call("DELETE", "/users/delete-user/dev-user-1").status).toBe(400);
  });

  it("stores step tasks, comments and progress", () => {
    const project = "prj-1006-mundra";
    const stage = "d-req-s1";
    const task = call("POST", "/project/stage-tasks", { project_id: project, stage_id: stage, title: "Call client" }).body.data;
    call("PATCH", `/project/stage-tasks/${task.task_id}`, { status: "completed" });
    call("POST", "/project/stage-comments", { project_id: project, stage_id: stage, content: "Done" });
    const work = call("GET", "/project/stage-tasks", null, { project_id: project, stage_id: stage }).body.data;
    expect(work.tasks[0].status).toBe("completed");
    expect(work.activity).toHaveLength(3);
    call("PATCH", `/project/update-project-stage/${project}/${stage}`, { status: "completed" });
    expect(getDb().projects.find((p) => p.project_id === project).completion_percentage).toBeGreaterThan(0);
  });

  it("keeps grievance notes with each update", () => {
    const updated = call("PUT", "/grievances/gr-1", { status: "closed", assigned_to: "u-neha", note: "Fixed" }).body.data;
    expect(updated).toMatchObject({ status: "closed", assigned_to: "u-neha" });
    expect(updated.notes.at(-1).note).toBe("Fixed");
  });
});
