// Sample leads and the endpoints described in Services/leadsApi.js. Everybody here is made up: the addresses
// end in .example and the numbers start with 555, which no Indian line uses.
const HOUR = 3600000;
const STATUSES = ["new", "contacted", "qualified", "closed"];
const email = (name, host) => `${name.split(" ")[0].toLowerCase()}@${host}.example`;
const phone = (i) => `+91 55500 ${String(10234 + i * 3571).slice(-5)}`;

const CONTACT_FORM = [
  // name, company, city, subject, message, status, hours ago
  ["Harsh Vyas", "Vyas Cold Storage", "Rajkot", "Cold storage building", "We are planning a 40 m x 90 m cold storage with a loading dock on one side. Please share a budget estimate and how long it takes from order to handover.", "new", 1],
  ["Meenal Joshi", "Joshi Agro Foods", "Nashik", "Warehouse quotation", "Need a warehouse of about 25,000 sq ft with 8 m clear height. The land is levelled and ready. Can someone visit the site this week?", "new", 4],
  ["Imran Shaikh", "Shaikh Auto Works", "Aurangabad", "Workshop shed", "Looking for a workshop shed with a 5 tonne crane. Do you also handle the foundation work?", "new", 9],
  ["Deepa Krishnan", "Krishnan Textiles", "Coimbatore", "Factory extension", "Our present factory is 30 m wide and we want to extend it by four more bays without stopping production.", "contacted", 27],
  ["Rajat Bansal", "Bansal Logistics", "Gurugram", "Logistics park", "Three buildings of roughly 60,000 sq ft each. Please send your company profile and similar completed projects.", "qualified", 50],
  ["Sonal Mistry", "", "Vadodara", "Farm shed", "I need a small open shed for farm equipment, about 12 m x 20 m.", "contacted", 73],
  ["Vikram Chauhan", "Chauhan Rice Mills", "Karnal", "Rice mill building", "Mill building with a mezzanine and dust extraction openings in the roof. Drawings attached to a separate email.", "qualified", 98],
  ["Aditi Rane", "Rane Sports Academy", "Pune", "Indoor sports hall", "Badminton hall with four courts. We need 9 m clear height and natural light from the north side.", "contacted", 124],
  ["Joseph D'Souza", "D'Souza Marine", "Panaji", "Boat repair shed", "The site is 300 m from the sea. What coating do you recommend and what warranty do you give?", "closed", 171],
  ["Nisha Agarwal", "Agarwal Packaging", "Indore", "Packaging unit", "Asking for a comparison between a steel building and RCC for an 18,000 sq ft packaging unit.", "closed", 220],
  ["Pranav Kulkarni", "Kulkarni Pharma", "Hyderabad", "Clean room shell", "Outer shell for a clean room block with insulated panels. Kindly call after 4 pm.", "qualified", 262],
  ["Ruchi Saxena", "Saxena Retail", "Lucknow", "Showroom structure", "Double-storey showroom with a glass front. Is a steel frame suitable for this?", "closed", 330],
];

const ARTICLES = ["Steel building or RCC: how to choose", "How wind load shapes your roof", "Five ways to cut PEB cost", "Planning a cold storage building"];
const BLOG_QUERY = [
  // name, article index, question, status, hours ago
  ["Tanvi Shetty", 0, "Does the cost comparison include foundation work, or only the structure above the ground?", "new", 2],
  ["Gaurav Pillai", 1, "Our site is on a hilltop near Mahabaleshwar. Would the terrain factor in your example still apply?", "new", 6],
  ["Fatima Ansari", 3, "What insulation thickness would you suggest for storing potatoes at 4 degrees?", "new", 15],
  ["Naveen Reddy", 2, "You mention using wider bay spacing. Is there a limit beyond which the purlins start costing more?", "contacted", 31],
  ["Kritika Bose", 0, "Can a steel building be extended to a second floor later if we plan for it now?", "contacted", 56],
  ["Mohit Garg", 1, "Which edition of IS 875 Part 3 did you use for the pressure coefficients?", "closed", 82],
  ["Swati Deshpande", 2, "Would you be able to review our existing BOQ and point out where we could save?", "qualified", 110],
  ["Arvind Nambiar", 3, "How do you stop condensation at the panel joints in a humid coastal town?", "qualified", 149],
  ["Leena Thomas", 0, "Is the 50 year life you mention valid without repainting?", "closed", 208],
];

const WHATSAPP = [
  // name, city, status, hours since the last message, [direction, text, minutes before the last message, file]
  ["Suresh Parmar", "Anand", "new", 0.3, [["in", "Hello, I saw your website. Do you make sheds for dairy farms?", 6], ["in", "Size will be 15 x 40 metre", 4], ["in", "Please tell price", 0]]],
  ["Kavita Menon", "Kochi", "new", 3, [["in", "Hi, can I get your brochure?", 2], ["in", "Also, do you work in Kerala?", 0]]],
  ["Ramesh Yadav", "Kanpur", "contacted", 8, [["in", "Need warehouse 100 x 200 feet", 190], ["out", "Thank you for writing to us. Is the land ready, and what clear height do you need?", 170], ["in", "Yes, land is ready. Height 25 feet", 24], ["in", "Sending the plot layout", 22, "plot-layout.pdf"], ["out", "Received, thank you. Our engineer will study it and call you tomorrow morning.", 0]]],
  ["Zoya Khan", "Bhopal", "qualified", 26, [["in", "We finalised the site for our bakery unit", 300], ["out", "Good to hear. Could you share the location and the plot size?", 280], ["in", "Mandideep industrial area, 2 acres", 60], ["out", "Would Thursday at 11 am suit you for a site visit?", 30], ["in", "Thursday is fine", 0]]],
  ["Bhavesh Solanki", "Morbi", "contacted", 47, [["in", "What is the rate per sq ft for a tile factory shed?", 45], ["out", "It depends on span, height and crane load. Could you share these three details?", 0]]],
  ["Anita Fernandes", "Margao", "qualified", 75, [["in", "Is the quotation valid until month end?", 90], ["out", "Yes, it is valid for 30 days from the date on the first page.", 40], ["in", "Thank you, we will confirm soon", 0]]],
  ["Dinesh Gowda", "Mysuru", "closed", 140, [["in", "Do you supply only roofing sheets?", 35], ["out", "We supply complete buildings only, sorry. A local sheet dealer will serve you faster.", 20], ["in", "Ok, thanks", 0]]],
];

function seedLeads() {
  const now = Date.now();
  const at = (ms) => new Date(now - ms).toISOString();
  const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  let n = 0;
  const base = (source, name, status) => ({ lead_id: `ld-${++n}`, source, name, status, phone: phone(n), email: "", company: "", city: "" });
  const messages = {};
  const leads = [
    ...CONTACT_FORM.map(([name, company, city, subject, message, status, hours]) => ({
      ...base("contact_form", name, status), email: email(name, company ? slug(company).replaceAll("-", "") : "mail"), company, city, subject, message, created_at: at(hours * HOUR),
    })),
    ...BLOG_QUERY.map(([name, article, message, status, hours], i) => ({
      ...base("blog_query", name, status), ...(i % 3 === 1 && { phone: "" }), email: email(name, "mail"), message, created_at: at(hours * HOUR),
      article_title: ARTICLES[article], article_url: `https://example.com/blog/${slug(ARTICLES[article])}`,
    })),
    ...WHATSAPP.map(([name, city, status, hours, thread]) => {
      const lead = base("whatsapp", name, status);
      messages[lead.lead_id] = thread.map(([direction, text, minutes, file_name], i) => ({
        message_id: `${lead.lead_id}-m${i + 1}`, direction, text, ...(file_name && { file_name }), sent_at: at(hours * HOUR + minutes * 60000),
      }));
      return { ...lead, city, message: thread.at(-1)[1], created_at: at(hours * HOUR) };
    }),
  ];
  return { leads, messages };
}

/** Adds the leads to a new or already saved mock database. */
export function ensureLeadData(db) {
  if (!db.leadData) db.leadData = seedLeads();
}

export function registerLeadRoutes({ route, getDb, save, ok, MockHttpError }) {
  const all = () => getDb().leadData.leads;
  const find = (id) => {
    const lead = all().find((l) => l.lead_id === id);
    if (!lead) throw new MockHttpError(404, "Lead not found");
    return lead;
  };

  route("GET", "/leads/summary", () => {
    const data = {};
    all().forEach((l) => {
      const s = (data[l.source] ||= { total: 0, new: 0 });
      s.total += 1;
      if (l.status === "new") s.new += 1;
    });
    return ok({ data });
  });

  route("GET", "/leads", ({ query }) => {
    const mine = all().filter((l) => l.source === query.source);
    const q = (query.search || "").trim().toLowerCase();
    const matching = mine.filter((l) => (!query.article || l.article_title === query.article)
      && (!q || [l.name, l.email, l.phone, l.company, l.city, l.subject, l.message, l.article_title].some((v) => String(v || "").toLowerCase().includes(q))));
    const counts = Object.fromEntries(STATUSES.map((s) => [s, matching.filter((l) => l.status === s).length]));
    const rows = matching.filter((l) => !query.status || l.status === query.status).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const limit = Math.max(1, parseInt(query.limit || "25", 10));
    const total_pages = Math.max(1, Math.ceil(rows.length / limit));
    const current_page = Math.min(Math.max(1, parseInt(query.page || "1", 10)), total_pages);
    return ok({
      data: rows.slice((current_page - 1) * limit, current_page * limit),
      pagination: { current_page, total_pages, total_count: rows.length },
      counts: { total: matching.length, ...counts },
      articles: [...new Set(mine.map((l) => l.article_title).filter(Boolean))].sort(),
    });
  });

  route("GET", "/leads/:id/messages", ({ params }) => ok({ data: { lead: find(params.id), messages: getDb().leadData.messages[params.id] || [] } }));

  route("PATCH", "/leads/:id", ({ params, body }) => {
    const lead = find(params.id);
    if (!STATUSES.includes(body?.status)) throw new MockHttpError(400, "Unknown status");
    lead.status = body.status;
    save();
    return ok({ data: lead });
  });
}
