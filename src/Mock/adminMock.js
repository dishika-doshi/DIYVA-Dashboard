// Mock data and endpoints for the admin screens (deals, contacts, employees, partnership, grievances,
// notifications, step tasks). Registered on the same in-browser backend as mockServer.js; all people
// and companies here are made up.
import { DEV_USER_ID } from "./mockData";

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString();
const ago = (days, hours = 0) => iso(Date.now() - days * DAY - hours * 3600000);
const newId = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const slug = (text) => text.toLowerCase().replace(/[^a-z]+/g, "");
const phone = (number) => [{ phone_number_extension: "91", phone_number: number, is_verified: true }];

const PERMISSIONS = [
  ["user", "Employees"], ["contact", "Contacts"], ["deal", "Deals"], ["department", "Departments"], ["stage", "Stages"],
].flatMap(([key, category]) => ["view", "create", "update", "delete"].map((action) => ({
  permission_code: `${key}.${action}`,
  permission_name: `${action[0].toUpperCase()}${action.slice(1)} ${category.toLowerCase()}`,
  description: `Can ${action} ${category.toLowerCase()}`,
  category: key,
}))).concat([{ permission_code: "partner.approve", permission_name: "Approve partners", description: "Can verify partner companies", category: "partner" }]);

const VIEW_ALL = ["user.view", "contact.view", "deal.view", "department.view", "stage.view"];

const TEAM = [
  // id, first, last, role, department, designation stage, on-time %, status, joined (days ago)
  [DEV_USER_ID, "Dev", "User", "superadmin", "d-eng", 1, 96, "verified", 420],
  ["u-aarav", "Aarav", "Mehta", "admin", "d-eng", 2, 92, "verified", 380],
  ["u-priya", "Priya", "Nair", "employee", "d-detail", 1, 88, "verified", 300],
  ["u-rohan", "Rohan", "Kulkarni", "employee", "d-eng", 2, 74, "verified", 260],
  ["u-sneha", "Sneha", "Iyer", "employee", "d-eng", 3, 97, "verified", 240],
  ["u-karan", "Karan", "Bhatt", "employee", "d-sales", 1, 83, "verified", 190],
  ["u-ishita", "Ishita", "Sen", "employee", "d-proc", 1, 79, "verified", 150],
  ["u-farhan", "Farhan", "Qureshi", "employee", "d-fab", 2, 66, "verified", 120],
  ["u-neha", "Neha", "Deshmukh", "admin", "d-sales", 4, 91, "verified", 95],
  ["u-tenzin", "Tenzin", "Dorji", "employee", "d-erect", 1, 0, "pending", 6],
];

const STAGES = ["1644151538", "1644151539", "1644151540", "1644151541", "1644151542", "1644151543", "1644151544", "1644151545"];
const PROBABILITY = [0.05, 0.15, 0.3, 0.45, 0.65, 0.75, 1, 0];

const COMPANIES = [
  // id, name, type, status, days, contact first, last, designation, GST
  ["c-apex", "Apex Steel Structures", "partner", "verified", 310, "Vikram", "Shah", "Director", true],
  ["c-sahyadri", "Sahyadri Buildcon", "partner", "verified", 270, "Meera", "Joshi", "Business Head", true],
  ["c-konkan", "Konkan Infra", "partner", "verified", 220, "Arjun", "Patil", "Partner", true],
  ["c-godavari", "Godavari Projects", "partner", "verified", 140, "Kavya", "Rao", "Project Head", false],
  ["c-tunga", "Tungabhadra Engineers", "partner", "verified", 118, "Suresh", "Gowda", "Proprietor", true],
  ["c-kutch", "Kutch Fabricators", "partner", "pending", 9, "Hiral", "Desai", "Owner", false],
  ["c-malwa", "Malwa Structurals", "partner", "pending", 3, "Dev", "Rathore", "Owner", true],
  ["c-coromandel", "Coromandel Erectors", "partner", "suspended", 205, "Lakshmi", "Pillai", "Manager", false],
  ["c-nova", "Nova Cold Chain", "customer", "verified", 260, "Ritu", "Malhotra", "Supply Chain Head", true],
  ["c-greenleaf", "Greenleaf Foods", "customer", "verified", 175, "Sameer", "Kohli", "Plant Manager", true],
  ["c-orbit", "Orbit Auto Components", "customer", "verified", 160, "Anjali", "Verma", "Operations Head", true],
  ["c-bluepeak", "Bluepeak Logistics", "customer", "verified", 88, "Nikhil", "Jain", "Warehouse Lead", false],
  ["c-solace", "Solace Pharma", "customer", "verified", 61, "Tara", "Menon", "Facilities Head", true],
  ["c-harvest", "Harvest Agro Mills", "customer", "pending", 12, "Gurpreet", "Singh", "Owner", false],
];

const DEALS = [
  // name, stage index, amount, company id, city, state, pincode, days ago, project id
  ["Warehouse Expansion - Jamnagar", 6, 48500000, "c-apex", "Jamnagar", "Gujarat", "361001", 34, "prj-1001-jamnagar"],
  ["Assembly Shed - Pune", 5, 36200000, "c-sahyadri", "Pune", "Maharashtra", "411001", 27, "prj-1002-pune"],
  ["Fulfilment Centre Extension", 6, 72400000, "c-konkan", "Bhiwandi", "Maharashtra", "421302", 90, "prj-1003-bhiwandi"],
  ["Logistics Park - Nashik", 2, 28900000, "c-godavari", "Nashik", "Maharashtra", "422001", 6, "prj-1004-nashik"],
  ["Steel Plant Shed", 4, 91500000, "c-tunga", "Vijayanagar", "Karnataka", "583275", 15, "prj-1005-vijayanagar"],
  ["Cold Storage - Mundra", 0, 18750000, "c-kutch", "Mundra", "Gujarat", "370421", 2, "prj-1006-mundra"],
  ["Cold Room Block B", 3, 12600000, "c-nova", "Sonipat", "Haryana", "131001", 11],
  ["Rice Mill Shed", 2, 9450000, "c-harvest", "Karnal", "Haryana", "132001", 8],
  ["Food Processing Unit", 5, 41200000, "c-greenleaf", "Nagpur", "Maharashtra", "440001", 21],
  ["Press Shop Building", 4, 33800000, "c-orbit", "Hosur", "Tamil Nadu", "635109", 18],
  ["Cross-dock Terminal", 1, 15400000, "c-bluepeak", "Ludhiana", "Punjab", "141001", 4],
  ["Formulation Plant Roof", 6, 26700000, "c-solace", "Baddi", "Himachal Pradesh", "173205", 45],
  ["Tool Room Annexe", 7, 6800000, "c-orbit", "Hosur", "Tamil Nadu", "635109", 52],
  ["Distribution Hub - Indore", 3, 52300000, "c-bluepeak", "Indore", "Madhya Pradesh", "452001", 13],
  ["Packaging Hall", 0, 11200000, "c-greenleaf", "Nagpur", "Maharashtra", "440001", 1],
  ["Vaccine Store", 2, 22400000, "c-solace", "Hyderabad", "Telangana", "500001", 9],
  ["Workshop Upgrade", 7, 4100000, "c-apex", "Rajkot", "Gujarat", "360001", 64],
  ["Fabrication Bay 3", 1, 8900000, "c-tunga", "Ballari", "Karnataka", "583101", 5],
  ["Ripening Chambers", 5, 17300000, "c-nova", "Azadpur", "Delhi", "110033", 23],
  ["Truck Docking Canopy", 6, 5600000, "c-bluepeak", "Ludhiana", "Punjab", "141001", 71],
  ["Seed Processing Shed", 4, 14850000, "c-harvest", "Karnal", "Haryana", "132001", 16],
  ["Engine Test Cell", 3, 38600000, "c-sahyadri", "Chakan", "Maharashtra", "410501", 20],
  ["Bonded Warehouse", 2, 61200000, "c-konkan", "Panvel", "Maharashtra", "410206", 7],
  ["Paint Shop Building", 5, 29400000, "c-godavari", "Sinnar", "Maharashtra", "422103", 29],
  ["Pre-engineered Office Block", 1, 7700000, "c-apex", "Jamnagar", "Gujarat", "361001", 3],
  ["Ambient Storage Unit", 0, 13900000, "c-nova", "Kundli", "Haryana", "131028", 0],
  ["Dispatch Shed", 6, 19800000, "c-greenleaf", "Amravati", "Maharashtra", "444601", 83],
];

function member(company, index = 0) {
  const [company_id, company_name, type, status, days, first, last, designation] = company;
  return {
    _id: `m-${company_id}-${index}`, user_id: `m-${company_id}-${index}`, company_id, company_name,
    first_name: first, last_name: last, email: `${slug(first)}@${slug(company_name)}.example`,
    phone_numbers: phone(`98${String(20011122 + days * 7919).slice(0, 8)}`),
    role: "admin", designation, account_type: type, account_status: status === "suspended" ? "pending" : status, created_at: ago(days),
  };
}

function seedAdmin(db) {
  const companies = COMPANIES.map(([company_id, company_name, company_type, account_status, days, , , , gst]) => ({
    _id: company_id, company_id, company_name, company_type, account_status, created_at: ago(days), gst_details: gst ? { registered: true } : null,
  }));
  const members = COMPANIES.map((c) => member(c));
  members.push(
    { ...member(COMPANIES[0], 1), first_name: "Pooja", last_name: "Trivedi", email: "pooja@apexsteelstructures.example", role: "employee", designation: "Estimator", created_at: ago(120) },
    { ...member(COMPANIES[8], 1), first_name: "Manav", last_name: "Arora", email: "manav@novacoldchain.example", role: "employee", designation: "Purchase Officer", created_at: ago(80) },
  );

  const contacts = members.filter((m) => m.account_type === "customer").map((m, i) => ({
    contact_id: `ct-${i + 1}`, first_name: m.first_name, last_name: m.last_name, email: m.email, phone_number: m.phone_numbers,
    position: m.designation, tags: i % 3 === 0 ? ["Decision maker"] : [], notes: "", customer_company_name: m.company_name,
    created_at: m.created_at, updated_at: m.created_at, account_status: m.account_status,
  }));

  const deals = DEALS.map(([deal_name, stage, deal_value, companyId, city, state, pincode, days, projectId], i) => {
    const owner = members.find((m) => m.company_id === companyId);
    return {
      _id: `deal-${1001 + i}`, deal_id: `deal-${1001 + i}`, deal_name, pipeline_id: "default", deal_stage_id: STAGES[stage], deal_value,
      probability: PROBABILITY[stage], deal_type: "Buyer", deal_status: stage === 6 ? "won" : stage === 7 ? "lost" : "open", notes: "",
      close_date: stage > 5 ? ago(Math.max(0, days - 12)) : iso(Date.now() + (14 + (i * 9) % 60) * DAY),
      created_at: ago(days, i % 9), created_user_name: `${owner.first_name} ${owner.last_name}`, created_user: owner, company_id: companyId,
      deal_company_name: owner.company_name, customers: owner.account_type === "customer" ? [owner] : [], project_id: projectId || null,
      deal_location: { address: `Plot ${12 + i * 3}, Industrial Area`, city, state, pincode },
    };
  });
  const dealAudits = Object.fromEntries(deals.map((d) => [d.deal_id, [
    { id: `${d.deal_id}-a1`, change_type: "deal_created", user_name: d.created_user_name, timestamp: d.created_at, changes: [] },
  ]]));

  const grievances = [
    ["Drawing revisions reaching the shop floor late", "Fabrication received revision C two days after it was approved, so two rafters had to be reworked.", "pending", "u-farhan", null, false, 1],
    ["Parking space for site visitors", "Visitors have no marked bays and block the loading gate in the morning.", "in_progress", "u-ishita", "u-neha", false, 5],
    ["Overtime not reflected in payslip", "Two weekend shifts from last month are missing.", "pending", "u-rohan", null, true, 3],
    ["Workstation too slow for STAAD models", "Large models take over ten minutes to open.", "in_progress", "u-sneha", "u-aarav", false, 9],
    ["Meeting room bookings overlap", "The calendar allows double bookings for the main room.", "closed", "u-karan", "u-neha", false, 24],
  ].map(([title, description, status, created_by, assigned_to, anonymous, days], i) => ({
    _id: `gr-${i + 1}`, title, description, status, created_by, assigned_to, anonymous, created_at: ago(days), updated_at: ago(days, -4),
    notes: status === "closed" ? [{ note: "Calendar rule added, overlaps are now blocked.", created_by: "u-neha", created_at: ago(20) }] : [],
  }));

  const notifications = [
    { title: "New deal added", message: "Ambient Storage Unit was added by Nova Cold Chain.", type: "new_deal", status: "delivered", created_at: ago(0, 1), deal_id: "deal-1026" },
    { title: "Partner waiting for approval", message: "Malwa Structurals registered and needs verification.", type: "partner_registered", status: "delivered", created_at: ago(0, 7) },
    { title: "New grievance", message: "Drawing revisions reaching the shop floor late.", type: "grievance_created", status: "delivered", created_at: ago(1) },
    { title: "Purchase order received", message: "Warehouse Expansion - Jamnagar moved to Purchase Order Received.", type: "deal_stage", status: "read", created_at: ago(3), deal_id: "deal-1001" },
  ].map((n, i) => ({ id: `nt-${i + 1}`, ...n }));

  const audit = (days, change_type, target, old_values, new_values, summary, by = "Dev User", role = "superadmin") => ({
    audit_id: newId("ua-"), created_at: ago(days), change_type, target_resource_type: "user", target_username: target,
    performed_by_username: by, performed_by_role: role, old_values, new_values, changes_summary: summary,
  });
  const userAudits = [
    audit(6, "create", "Tenzin Dorji", {}, { role: "employee", account_status: "pending", departments: ["Erection"] }, "Account created"),
    audit(14, "permission_change", "Karan Bhatt", { permissions: ["deal.view"] }, { permissions: ["deal.view", "deal.create", "deal.update"] }, "Deal permissions extended", "Neha Deshmukh", "admin"),
    audit(32, "role_change", "Neha Deshmukh", { role: "employee" }, { role: "admin" }, "Promoted to admin"),
    audit(58, "update", "Farhan Qureshi", { departments: ["Procurement"] }, { departments: ["Fabrication"] }, "Moved to another department", "Aarav Mehta", "admin"),
    audit(95, "create", "Neha Deshmukh", {}, { role: "employee", account_status: "pending" }, "Account created"),
  ];

  db.admin = { companies, members, contacts, deals, dealAudits, grievances, notifications, userAudits, tasks: [], activity: [], chats: [] };
}

/** Adds the admin data to a new or already saved mock database without touching anything else in it. */
export function ensureAdminData(db) {
  if (db.admin) return;
  seedAdmin(db);

  TEAM.forEach(([user_id, first_name, last_name, role, dept, stage, onTimeCompletionRate, account_status, days]) => {
    const extra = {
      role, account_type: "platform_provider", account_status, departments: [dept], user_role: [`${dept}-s${stage}`],
      phone_numbers: phone(`97${String(30456789 + days * 6373).slice(0, 8)}`), activityMetrics: { onTimeCompletionRate }, created_at: ago(days),
      address: { street_address: "14 Station Road", city: "Pune", state: "Maharashtra", country: "India", postal_code: "411001" },
      permissions: role === "admin" ? PERMISSIONS.map((p) => p.permission_code) : role === "employee" ? VIEW_ALL : [],
    };
    const existing = db.users.find((u) => u.user_id === user_id);
    if (existing) Object.assign(existing, { ...extra, ...existing });
    else db.users.push({ user_id, first_name, last_name, email: `${slug(first_name)}@example.com`, ...extra });
  });

  const about = {
    "d-req": ["Scope", "Client"], "d-sales": ["Commercial"], "d-eng": ["Design", "Calculations"], "d-detail": ["Drawings"],
    "d-proc": ["Vendors"], "d-fab": ["Workshop"], "d-erect": ["Site"],
  };
  db.departments.forEach((d) => {
    if (!d.tags?.length) d.tags = about[d.department_id] || [];
    d.created_at ||= ago(400);
  });
  Object.values(db.files || {}).flat().forEach((f) => {
    f.department_name ||= f.is_qrf ? "Requirements" : /soil|geotech/i.test(f.filename) ? "Engineering Design" : "Detail Engineering";
  });

  const [project] = db.projects;
  const step = db.projectStages[project?.project_id]?.find((s) => s.department_id === "d-eng");
  if (step) {
    [["Check column base plate sizes", "in-progress", "u-rohan", 4], ["Update load combinations", "todo", "u-sneha", 6], ["Share wind summary with detailing", "todo", null, 9]]
      .forEach(([title, status, assignee_id, due], i) => {
        db.admin.tasks.push({ task_id: `tk-${i + 1}`, project_id: project.project_id, stage_id: step.stage_id, title, description: "", status, assignee_id, due_date: iso(Date.now() + due * DAY), created_at: ago(2, i) });
        db.admin.activity.push({ id: `ac-${i + 1}`, project_id: project.project_id, stage_id: step.stage_id, type: "activity", user_name: "System", content: `created task “${title}”`, created_at: ago(2, i) });
      });
    db.admin.activity.unshift({ id: "ac-0", project_id: project.project_id, stage_id: step.stage_id, type: "comment", user_id: "u-aarav", user_name: "Aarav Mehta", content: "Base plates follow the revised soil report. Please use the 200 kPa bearing value.", created_at: ago(1) });
    db.admin.chats.push(
      { message_id: "ms-1", project_id: project.project_id, dept_id: "d-eng", sender_id: "u-aarav", sender_name: "Aarav Mehta", user_type: "admin", content: "Wind results are in. Governing case is 90° with internal suction.", timestamp: ago(2, 3) },
      { message_id: "ms-2", project_id: project.project_id, dept_id: "d-eng", sender_id: "u-sneha", sender_name: "Sneha Iyer", user_type: "employee", content: "Thanks, I will update the rafter design today.", reply_to_message_id: "ms-1", timestamp: ago(2, 1) },
    );
  }
}

export function registerAdminRoutes({ route, getDb, save, ok, MockHttpError }) {
  const store = () => getDb().admin;
  const has = (search, ...values) => {
    const q = String(search || "").trim().toLowerCase();
    return !q || values.some((v) => String(v ?? "").toLowerCase().includes(q));
  };
  const find = (list, key, id, what) => {
    const hit = list.find((x) => x[key] === id);
    if (!hit) throw new MockHttpError(404, `${what} not found`);
    return hit;
  };
  const pageOf = (rows, query) => {
    const limit = Math.max(1, parseInt(query.limit || "25", 10));
    const total = rows.length;
    const total_pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(1, parseInt(query.page || "1", 10)), total_pages);
    const data = rows.slice((page - 1) * limit, page * limit);
    return { data, meta: { current_page: page, total_pages, total_count: total, total_records: total, showing: data.length, limit } };
  };
  const newest = (rows) => [...rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const me = () => {
    const user = { ...getDb().users.find((u) => u.user_id === DEV_USER_ID), ...(getDb().profile || {}) };
    return { id: DEV_USER_ID, name: `${user.first_name} ${user.last_name}`.trim(), role: user.role };
  };
  const notify = (n) => store().notifications.unshift({ id: newId("nt-"), status: "delivered", created_at: iso(Date.now()), ...n });
  const nameOf = (id) => {
    const u = getDb().users.find((x) => x.user_id === id);
    return u ? `${u.first_name} ${u.last_name}` : "Unassigned";
  };

  /* --- dashboard --- */
  route("GET", "/dashboard/get-dashboard", () => {
    const d = getDb();
    return ok({
      dashboard: {
        departments: [{ status: "active", count: d.departments.filter((x) => x.status === "active").length }],
        platform_employees: d.users.length,
        projects: { total_count: d.projects.length },
        partner_companies: d.admin.companies.filter((c) => c.company_type === "partner").length,
      },
    });
  });

  /* --- deals --- */
  const matchDeal = (q) => (d) => has(q, d.deal_name, d.deal_company_name, d.created_user_name, d.notes, d.deal_location?.city, d.deal_location?.state, d.deal_location?.address);
  route("GET", "/deals/get-all-deals", ({ query }) => {
    const { data, meta } = pageOf(newest(store().deals.filter(matchDeal(query.search))), query);
    return ok({ data, meta, commons: {} });
  });
  route("GET", "/deals/get-all-deals/:id", ({ params }) => ok({ data: find(store().deals, "deal_id", params.id, "Deal") }));
  route("GET", "/deals/get-all-deals-company/:id", ({ params, query }) => {
    const { data, meta } = pageOf(newest(store().deals.filter((d) => d.company_id === params.id)), query);
    return ok({ data, pagination: meta });
  });
  route("GET", "/deals/deal/:id/audits", ({ params }) => ok({ data: store().dealAudits[params.id] || [] }));
  const auditDeal = (deal, change_type, field, previous, next) => {
    (store().dealAudits[deal.deal_id] ||= []).unshift({ id: newId("da-"), change_type, user_name: me().name, timestamp: iso(Date.now()), changes: [{ field, previous, new: next }] });
  };
  route("PATCH", "/deals/update-deal-stage/:id", ({ params, body }) => {
    const deal = find(store().deals, "deal_id", params.id, "Deal");
    const index = STAGES.indexOf(body?.deal_stage_id);
    if (index < 0) throw new MockHttpError(400, "Choose a valid stage.");
    auditDeal(deal, "stage_changed", "deal_stage_id", deal.deal_stage_id, STAGES[index]);
    Object.assign(deal, { deal_stage_id: STAGES[index], probability: PROBABILITY[index], deal_status: index === 6 ? "won" : index === 7 ? "lost" : "open" });
    save();
    return ok({ message: "Deal stage updated.", data: deal });
  });
  route("PATCH", "/deals/update-deal/:id", ({ params, body }) => {
    const deal = find(store().deals, "deal_id", params.id, "Deal");
    ["deal_value", "close_date", "notes"].forEach((field) => {
      if (body?.[field] === undefined || body[field] === deal[field]) return;
      auditDeal(deal, "deal_updated", field, deal[field], body[field]);
      deal[field] = body[field];
    });
    save();
    return ok({ message: "Deal updated.", data: deal });
  });
  route("POST", "/project/create-with-deal", ({ body }) => {
    const d = getDb();
    const contact = d.admin.contacts.find((c) => c.contact_id === body?.contact_ids);
    if (!body?.project_name || !body?.client_company_name || !contact) throw new MockHttpError(400, "Project name, company and contact are required.");
    const project_id = newId("prj-");
    const created_at = iso(Date.now());
    const customer = `${contact.first_name} ${contact.last_name}`;
    d.projects.push({
      project_id, project_name: body.project_name, client_company_name: body.client_company_name, partner_name: customer,
      partner_details: { first_name: contact.first_name, last_name: contact.last_name, email: contact.email, account_type: "customer", phone_numbers: contact.phone_number, profile_url: null },
      status: "draft", completion_percentage: 0, created_at, qrf: "pune",
    });
    d.files[project_id] = [];
    d.projectStages[project_id] = d.stages.filter((s) => s.status !== "deleted").map((s, i) => ({
      stage_id: s.stage_id, department_id: s.department_id, stage_name: s.stage_name, stage_description: s.stage_description,
      priority: (i % 3) + 1, status: "not_started", is_completed: false, deadline: null, members: [],
    }));
    const deal = {
      _id: newId("deal-"), deal_name: body.project_name, pipeline_id: "default", deal_stage_id: STAGES[0], deal_value: body.deal_actual_cost || 0,
      probability: PROBABILITY[0], deal_type: "Buyer", deal_status: "open", notes: body.notes || "", close_date: body.close_date || null, created_at,
      created_user_name: customer, created_user: { ...contact, phone_numbers: contact.phone_number, account_type: "customer", company_name: contact.customer_company_name },
      company_id: null, deal_company_name: body.client_company_name, customers: [contact], project_id, deal_location: body.location,
    };
    deal.deal_id = deal._id;
    d.admin.deals.push(deal);
    d.admin.dealAudits[deal.deal_id] = [{ id: newId("da-"), change_type: "deal_created", user_name: me().name, timestamp: created_at, changes: [] }];
    notify({ title: "New deal added", message: `${deal.deal_name} was added for ${deal.deal_company_name}.`, type: "new_deal", deal_id: deal.deal_id });
    save();
    return ok({ data: { project_id, deal_id: deal.deal_id } }, 201);
  });

  /* --- contacts --- */
  const matchContact = (q) => (c) => has(q, `${c.first_name} ${c.last_name}`, c.email, c.customer_company_name, c.phone_number?.[0]?.phone_number);
  const contactList = ({ query }) => {
    const { data, meta } = pageOf(newest(store().contacts.filter(matchContact(query.search))), query);
    return ok({ contacts: data, pagination: meta });
  };
  route("GET", "/contact/get-all-contacts", contactList);
  route("GET", "/contact/get-company-contacts", ({ query }) => contactList({ query: { limit: "500", ...query } }));
  route("GET", "/users/get-all-employee-partner", ({ query }) => {
    const rows = store().members.filter((m) => m.account_type === "partner" && has(query.search, `${m.first_name} ${m.last_name}`, m.email, m.company_name));
    const { data, meta } = pageOf(newest(rows), query);
    return ok({ users: data, pagination: meta });
  });
  const clash = (body, id) => store().contacts.find((c) => c.contact_id !== id && (
    (body.email && c.email.toLowerCase() === body.email.toLowerCase()) ||
    body.phone_number?.some((p) => c.phone_number?.some((q) => q.phone_number === p.phone_number))));
  route("POST", "/contact/add-contact", ({ body }) => {
    const existing = clash(body);
    if (existing) throw new MockHttpError(409, "A contact with this email or phone number already exists.", { result: existing });
    const now = iso(Date.now());
    const contact = { contact_id: newId("ct-"), position: "", tags: [], notes: "", customer_company_name: "", ...body, account_status: "pending", created_at: now, updated_at: now };
    store().contacts.push(contact);
    save();
    return ok({ result: contact }, 201);
  });
  route("PATCH", "/contact/update-contact/:id", ({ params, body }) => {
    const contact = find(store().contacts, "contact_id", params.id, "Contact");
    if (clash({ phone_number: body.phone_number }, params.id)) throw new MockHttpError(409, "Another contact already uses this phone number.");
    Object.assign(contact, body, { updated_at: iso(Date.now()) });
    save();
    return ok({ result: contact });
  });
  route("DELETE", "/contact/delete-contact/:id", ({ params }) => {
    find(store().contacts, "contact_id", params.id, "Contact");
    store().contacts = store().contacts.filter((c) => c.contact_id !== params.id);
    save();
    return ok({ message: "Contact deleted." });
  });
  route("PUT", "/contact/verify-contact-manual/:id", ({ params }) => {
    Object.assign(find(store().contacts, "contact_id", params.id, "Contact"), { account_status: "verified", updated_at: iso(Date.now()) });
    save();
    return ok({ message: "Contact verified." });
  });

  /* --- employees --- */
  const auditUser = (change_type, user, old_values, new_values, changes_summary) => {
    const by = me();
    store().userAudits.unshift({ audit_id: newId("ua-"), created_at: iso(Date.now()), change_type, target_resource_type: "user", target_username: `${user.first_name} ${user.last_name}`, performed_by_username: by.name, performed_by_role: by.role, old_values, new_values, changes_summary });
  };
  route("GET", "/users/get-users-company-by-id", () => {
    const d = getDb();
    return { users: d.users.map((u) => (u.user_id === DEV_USER_ID ? { ...u, ...(d.profile || {}) } : u)) };
  });
  route("GET", "/rbac/get-permissions", () => ok({ data: PERMISSIONS }));
  route("GET", "/user-audits/get-audits", () => ok({ data: { audit_data: store().userAudits } }));
  route("POST", "/users/add-user", ({ body }) => {
    const d = getDb();
    if (d.users.some((u) => u.email.toLowerCase() === body?.email?.toLowerCase())) throw new MockHttpError(409, "An employee with this email already exists.");
    const user = { ...body, user_id: newId("u-"), account_type: "platform_provider", account_status: body.account_status || "pending", phone_numbers: [].concat(body.phone_numbers || []), activityMetrics: {}, created_at: iso(Date.now()) };
    delete user.password;
    d.users.push(user);
    auditUser("create", user, {}, { role: user.role, account_status: user.account_status }, "Account created");
    save();
    return ok({ message: "Employee added.", user }, 201);
  });
  route("POST", "/users/update-user-profile/:id", ({ form }) => {
    const file = form?.get("image_file");
    if (!file) throw new MockHttpError(400, "Attach a picture");
    // Small pictures are kept across reloads; larger ones would fill the browser's storage.
    if (file.size < 400 * 1024) {
      const reader = new FileReader();
      reader.onload = () => { const d = getDb(); d.profile = { ...(d.profile || {}), profile_url: reader.result }; save(); };
      reader.readAsDataURL(file);
    }
    return ok({ data: { profile_image_url: URL.createObjectURL(file) } });
  });
  route("PATCH", "/users/update-user/:id", ({ params, body }) => {
    const d = getDb();
    const changes = { ...(body || {}) };
    delete changes.password;
    if (changes.phone_numbers) changes.phone_numbers = [].concat(changes.phone_numbers);
    const user = find(d.users, "user_id", params.id, "Employee");
    // The signed-in user's own edits also feed the Profile screen.
    if (params.id === DEV_USER_ID) {
      const profile = Object.fromEntries(["first_name", "last_name", "phone_numbers", "departments"].filter((k) => changes[k] !== undefined).map((k) => [k, changes[k]]));
      d.profile = { ...(d.profile || {}), ...profile };
    }
    const changed = Object.keys(changes).filter((k) => JSON.stringify(user[k]) !== JSON.stringify(changes[k]));
    const before = Object.fromEntries(changed.map((k) => [k, user[k]]));
    Object.assign(user, changes);
    if (changed.length) {
      auditUser(changed.includes("role") ? "role_change" : changed.includes("permissions") ? "permission_change" : "update", user, before, Object.fromEntries(changed.map((k) => [k, changes[k]])), "Account updated");
    }
    save();
    return ok({ message: "Employee updated.", user });
  });
  route("DELETE", "/users/delete-user/:id", ({ params }) => {
    const d = getDb();
    if (params.id === DEV_USER_ID) throw new MockHttpError(400, "You can't delete your own account.");
    const user = find(d.users, "user_id", params.id, "Employee");
    d.users = d.users.filter((u) => u.user_id !== params.id);
    auditUser("delete", user, { role: user.role, account_status: user.account_status }, {}, "Account deleted");
    save();
    return ok({ message: "Employee deleted." });
  });

  /* --- partnership --- */
  const activeIds = () => new Set(store().deals.map((d) => d.company_id));
  const companiesOf = (query) => newest(store().companies.filter((c) => c.company_type === query.company_type && has(query.search, c.company_name)));
  route("GET", "/company/get-company-counter-dashboard", ({ query }) => {
    const rows = companiesOf({ company_type: query.company_type });
    const active = rows.filter((c) => c.account_status === "verified" && activeIds().has(c.company_id)).length;
    return ok({
      data: {
        total_companies: rows.length, verified_companies: rows.filter((c) => c.account_status === "verified").length,
        pending_companies: rows.filter((c) => c.account_status === "pending").length, active_partners: active, active_customers: active,
      },
    });
  });
  route("GET", "/company/get-all-company", ({ query }) => {
    const { data, meta } = pageOf(companiesOf(query).filter((c) => !query.account_status || c.account_status === query.account_status), query);
    return ok({ data, pagination: meta });
  });
  route("GET", "/users/active-company-list", ({ query }) => {
    const { data, meta } = pageOf(companiesOf(query).filter((c) => c.account_status === "verified" && activeIds().has(c.company_id)), query);
    return ok({ data, pagination: meta });
  });
  route("GET", "/users/get-all-company-members/:id", ({ params }) => store().members.filter((m) => m.company_id === params.id));
  route("POST", "/saas/approve-partner", ({ body }) => {
    const company = find(store().companies, "company_id", body?.company_id, "Company");
    company.account_status = "verified";
    store().members.filter((m) => m.company_id === company.company_id).forEach((m) => { m.account_status = "verified"; });
    save();
    return ok({ message: "Company approved.", data: company });
  });

  /* --- grievances --- */
  route("GET", "/grievances", () => store().grievances);
  route("POST", "/grievances", ({ body }) => {
    if (!body?.title?.trim() || !body?.description?.trim()) throw new MockHttpError(400, "Add a title and a description.");
    const now = iso(Date.now());
    const grievance = { _id: newId("gr-"), title: body.title, description: body.description, anonymous: Boolean(body.anonymous), status: "pending", created_by: DEV_USER_ID, assigned_to: null, notes: [], created_at: now, updated_at: now };
    store().grievances.push(grievance);
    save();
    return ok({ data: grievance }, 201);
  });
  route("PUT", "/grievances/:id", ({ params, body }) => {
    const grievance = find(store().grievances, "_id", params.id, "Grievance");
    const now = iso(Date.now());
    Object.assign(grievance, { status: body.status ?? grievance.status, assigned_to: body.assigned_to || null, updated_at: now });
    if (body.note) grievance.notes.push({ note: body.note, created_by: DEV_USER_ID, created_at: now });
    save();
    return ok({ data: grievance });
  });

  /* --- notifications --- */
  route("GET", "/notifications", () => ok({ notifications: newest(store().notifications) }));
  route("PUT", "/notifications/read-all", () => {
    store().notifications.forEach((n) => { n.status = "read"; });
    save();
    return ok({});
  });
  route("PUT", "/notifications/:id/read", ({ params }) => {
    find(store().notifications, "id", params.id, "Notification").status = "read";
    save();
    return ok({});
  });
  route("DELETE", "/notifications/:id", ({ params }) => {
    store().notifications = store().notifications.filter((n) => n.id !== params.id);
    save();
    return ok({});
  });

  /* --- project steps: members, status, tasks, comments --- */
  const stepOf = (projectId, stageId) => find(getDb().projectStages[projectId] || [], "stage_id", stageId, "Step");
  const log = (projectId, stageId, content, type = "activity") => {
    const entry = { id: newId("ac-"), project_id: projectId, stage_id: stageId, type, user_id: DEV_USER_ID, user_name: me().name, content, created_at: iso(Date.now()) };
    store().activity.unshift(entry);
    return entry;
  };
  route("POST", "/project/add-project-member", ({ body }) => {
    const step = stepOf(body?.project_id, body?.stage_id);
    if (!step.members.some((m) => m.user_id === body.user_id)) step.members.push({ user_id: body.user_id });
    save();
    return ok({ message: "Member added." });
  });
  route("POST", "/project/unassign-project-member", ({ body }) => {
    const step = stepOf(body?.project_id, body?.stage_id);
    step.members = step.members.filter((m) => m.user_id !== body.user_id);
    save();
    return ok({ message: "Member removed." });
  });
  route("PATCH", "/project/update-project-stage/:projectId/:stageId", ({ params, body }) => {
    const step = stepOf(params.projectId, params.stageId);
    if (body?.status && body.status !== step.status) {
      Object.assign(step, { status: body.status, is_completed: body.status === "completed" });
      log(params.projectId, params.stageId, `changed the step status to ${body.status.replaceAll("_", " ")}`);
      const all = getDb().projectStages[params.projectId];
      const project = getDb().projects.find((p) => p.project_id === params.projectId);
      project.completion_percentage = Math.round((all.filter((s) => s.is_completed).length / all.length) * 100);
    }
    if (body?.stage_description !== undefined) {
      step.stage_description = body.stage_description;
      log(params.projectId, params.stageId, "changed the description");
    }
    if (body?.deadline !== undefined) {
      step.deadline = body.deadline;
      log(params.projectId, params.stageId, body.deadline ? "changed the deadline" : "removed the deadline");
    }
    save();
    return ok({ data: step });
  });
  route("GET", "/project/stage-tasks", ({ query }) => {
    const mine = (x) => x.project_id === query.project_id && x.stage_id === query.stage_id;
    return ok({ data: { tasks: store().tasks.filter(mine), activity: newest(store().activity.filter(mine)) } });
  });
  route("POST", "/project/stage-tasks", ({ body }) => {
    stepOf(body?.project_id, body?.stage_id);
    if (!body.title?.trim()) throw new MockHttpError(400, "Give the task a title.");
    const task = { task_id: newId("tk-"), project_id: body.project_id, stage_id: body.stage_id, title: body.title.trim(), description: body.description || "", status: "todo", assignee_id: body.assignee_id || null, due_date: body.due_date || null, created_at: iso(Date.now()) };
    store().tasks.unshift(task);
    log(task.project_id, task.stage_id, `created task “${task.title}”`);
    save();
    return ok({ data: task }, 201);
  });
  route("PATCH", "/project/stage-tasks/:id", ({ params, body }) => {
    const task = find(store().tasks, "task_id", params.id, "Task");
    if (body.status && body.status !== task.status) log(task.project_id, task.stage_id, `moved “${task.title}” to ${body.status.replace("-", " ")}`);
    if (body.title && body.title !== task.title) log(task.project_id, task.stage_id, `renamed “${task.title}” to “${body.title}”`);
    if (body.assignee_id !== undefined && body.assignee_id !== task.assignee_id) log(task.project_id, task.stage_id, body.assignee_id ? `assigned “${task.title}” to ${nameOf(body.assignee_id)}` : `unassigned “${task.title}”`);
    Object.assign(task, body);
    save();
    return ok({ data: task });
  });
  route("DELETE", "/project/stage-tasks/:id", ({ params }) => {
    const task = find(store().tasks, "task_id", params.id, "Task");
    store().tasks = store().tasks.filter((t) => t !== task);
    log(task.project_id, task.stage_id, `deleted task “${task.title}”`);
    save();
    return ok({});
  });
  route("POST", "/project/stage-comments", ({ body }) => {
    stepOf(body?.project_id, body?.stage_id);
    if (!body.content?.trim()) throw new MockHttpError(400, "Write a comment first.");
    const entry = log(body.project_id, body.stage_id, body.content.trim(), "comment");
    save();
    return ok({ data: entry }, 201);
  });

  /* --- chat (newest first, 20 per page, like the original API) --- */
  const chatPage = (rows, page = 1) => newest(rows.map((m) => ({ ...m, created_at: m.timestamp }))).slice((page - 1) * 20, page * 20);
  route("GET", "/project/get-chats-department", ({ query }) =>
    ok({ data: chatPage(store().chats.filter((m) => m.project_id === query.project_id && m.dept_id === query.dept_id), Number(query.page) || 1) }));
  route("GET", "/project/get-chats-partner", ({ query }) =>
    ok({ data: chatPage(store().chats.filter((m) => m.project_id === query.project_id && m.is_partner_message)) }));
  route("POST", "/project/send-message", ({ body, form }) => {
    const m = body || Object.fromEntries([...form.entries()].filter(([k]) => k !== "file"));
    const file = form?.get("file");
    const by = me();
    const message = {
      message_id: newId("ms-"), project_id: m.project_id, dept_id: m.sender_dept_id || null, partner_id: m.partner_id || null,
      sender_id: DEV_USER_ID, sender_name: by.name, user_type: by.role, content: m.content || "",
      is_partner_message: String(m.is_partner_message) === "true", reply_to_message_id: m.reply_to_message_id || null, timestamp: iso(Date.now()),
      file_metadata: file ? { filename: file.name, size: file.size, mime_type: file.type || "application/octet-stream" } : null,
    };
    store().chats.push(message);
    save();
    return ok({ data: message }, 201);
  });
}
