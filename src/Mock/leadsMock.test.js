import { beforeEach, describe, expect, it } from "vitest";
import { getDb, handleMockRequest, resetMockDb } from "./mockServer";

const call = (method, path, body, query) => handleMockRequest({ method, path, body, query });

describe("lead mock data", () => {
  beforeEach(() => resetMockDb());

  it("keeps the three sources apart", () => {
    ["contact_form", "blog_query", "whatsapp"].forEach((source) => {
      const { data, counts } = call("GET", "/leads", null, { source }).body;
      expect(data.length).toBeGreaterThan(0);
      expect(data.every((l) => l.source === source)).toBe(true);
      expect(counts.new + counts.contacted + counts.qualified + counts.closed).toBe(counts.total);
    });
  });

  it("filters by status, article and search, and pages", () => {
    const fresh = call("GET", "/leads", null, { source: "contact_form", status: "new" }).body;
    expect(fresh.data.every((l) => l.status === "new")).toBe(true);
    expect(fresh.counts.total).toBeGreaterThan(fresh.data.length);
    const [article] = call("GET", "/leads", null, { source: "blog_query" }).body.articles;
    expect(call("GET", "/leads", null, { source: "blog_query", article }).body.data.every((l) => l.article_title === article)).toBe(true);
    expect(call("GET", "/leads", null, { source: "whatsapp", search: "bakery" }).body.data).toHaveLength(0);
    expect(call("GET", "/leads", null, { source: "contact_form", search: "nashik" }).body.data).toHaveLength(1);
    expect(call("GET", "/leads", null, { source: "contact_form", limit: "5", page: "3" }).body.data).toHaveLength(2);
  });

  it("changes a status and refuses unknown ones", () => {
    const [lead] = call("GET", "/leads", null, { source: "whatsapp", status: "new" }).body.data;
    const before = call("GET", "/leads/summary").body.data.whatsapp.new;
    expect(call("PATCH", `/leads/${lead.lead_id}`, { status: "contacted" }).body.data.status).toBe("contacted");
    expect(call("GET", "/leads/summary").body.data.whatsapp.new).toBe(before - 1);
    expect(call("PATCH", `/leads/${lead.lead_id}`, { status: "won" }).status).toBe(400);
    expect(call("GET", "/leads/nope/messages").status).toBe(404);
  });

  it("returns a conversation in order, ending with the message shown in the list", () => {
    const [lead] = getDb().leadData.leads.filter((l) => l.source === "whatsapp");
    const { messages } = call("GET", `/leads/${lead.lead_id}/messages`).body.data;
    expect(messages.at(-1).text).toBe(lead.message);
    expect([...messages].sort((a, b) => new Date(a.sent_at) - new Date(b.sent_at))).toEqual(messages);
  });
});
