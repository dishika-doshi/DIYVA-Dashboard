let idSequence = 0;

// The time part keeps ids unique after a reload, when the counter restarts but saved records stay.
export const uid = (prefix = "mock-") => `${prefix}${Date.now().toString(36)}${++idSequence}`;
export const DEV_USER_ID = "dev-user-1";

export const USERS = [
  {
    user_id: DEV_USER_ID,
    first_name: "Dev",
    last_name: "User",
    email: "dev@example.com",
    role: "superadmin",
    account_type: "platform_provider",
    account_status: "verified",
  },
  { user_id: "u-aarav", first_name: "Aarav", last_name: "Mehta", email: "aarav@example.com" },
  { user_id: "u-priya", first_name: "Priya", last_name: "Nair", email: "priya@example.com" },
  { user_id: "u-rohan", first_name: "Rohan", last_name: "Kulkarni", email: "rohan@example.com" },
  { user_id: "u-sneha", first_name: "Sneha", last_name: "Iyer", email: "sneha@example.com" },
];

export const QRF_DIMS = {
  jamnagar: { location: "Jamnagar, Gujarat", width: 36, length: 72, eaveHeight: 9, roofSlope: 5.7, baySpacing: 6, windSpeed: 47 },
  pune: { location: "Pune, Maharashtra", width: 30, length: 60, eaveHeight: 8, roofSlope: 5.7, baySpacing: 6, windSpeed: 39 },
  bhiwandi: { location: "Bhiwandi, Maharashtra", width: 42, length: 84, eaveHeight: 10, roofSlope: 4.8, baySpacing: 7, windSpeed: 39 },
  nashik: { location: "Nashik, Maharashtra", width: 24, length: 48, eaveHeight: 7, roofSlope: 5.7, baySpacing: 6, windSpeed: 39 },
  jsw: { location: "Vijayanagar, Karnataka", width: 40, length: 80, eaveHeight: 11, roofSlope: 5, baySpacing: 8, windSpeed: 39 },
};

export const WIND_SECTIONS = [
  "wind_calculation", "girts_purlins", "canopy", "mezzanine",
  "accessories", "design_loads", "part_b_synthesis", "part_c_synthesis",
];

const field = (desc, details) => ({ desc, details });

export function buildQrf(dim) {
  const blank = !!dim.blank;
  const value = (v) => (blank ? "" : v);
  return {
    category_1_header_metadata: {
      project_name: field("Project name", value(dim.projectName || "Industrial warehouse")),
      document_type: field("Document type", "Quantity Requirements Form"),
    },
    category_2_client_project_info: {
      client_name: field("Client", value(dim.client || "DIY Prefab Demo Client")),
      site_location: field("Site location", value(dim.location)),
    },
    category_4_dimensions_geometry: {
      total_width_m: value(dim.width),
      total_length_m: value(dim.length),
      eave_height_m: value(dim.eaveHeight),
      roof_slope_deg: value(dim.roofSlope),
      bay_spacing_m: value(dim.baySpacing),
      purlin_spacing_m: value(1.5),
      girt_spacing_m: value(1.5),
      building_details: [{
        area_name: "Main building",
        areas: [{
          total_width_m: value(dim.width),
          total_length_m: value(dim.length),
          eave_height_m: value(dim.eaveHeight),
          roof_slope_deg: value(dim.roofSlope),
          bay_spacing_m: value(dim.baySpacing),
        }],
      }],
    },
    category_15_design_data: {
      basic_wind_speed: field("Basic wind speed", value(dim.windSpeed)),
      wind_speed_unit: field("Wind speed unit", "m/s"),
      seismic_zone: field("Seismic zone", value("III")),
    },
    category_23_derived_geometry: {
      building_details: {
        areas: [{
          total_width_m: value(dim.width),
          total_length_m: value(dim.length),
          eave_height_m: value(dim.eaveHeight),
          roof_slope_deg: value(dim.roofSlope),
          bay_spacing_m: value(dim.baySpacing),
        }],
      },
    },
  };
}

export function buildWindOutputs(qrf) {
  const dims = qrf?.category_4_dimensions_geometry || {};
  const read = (key, fallback) => Number(dims[key]?.details ?? dims[key]) || fallback;
  const width = read("total_width_m", 30);
  const length = read("total_length_m", 60);
  const eaveHeight = read("eave_height_m", 8);
  const speed = Number(qrf?.category_15_design_data?.basic_wind_speed?.details) || 39;
  return {
    location: { address: "Demo industrial site", lat: 22.47, lng: 70.06, address_accurate: true, building_elevation_m: 15, upwind_elevation_m: 15 },
    building_dimensions: { width, length, eave_height: eaveHeight, roof_slope_deg: 5.7, girt_spacing: 1.5, purlin_spacing: 1.5, bay_spacing: 6 },
    tributary_areas: { column: 18, rafter: 12, purlin: 9, girt: 12 },
    wind_factors: { Vb: speed, K1: 1, K2: 1, K3: 1, K4: 1, Kd: 0.9, Kc: 0.9, Ka: { rafter: 1, column: 1, purlin: 1, girt: 1 }, terrain_category: 2, terrain_confidence: "medium", terrain_description: "Open industrial surroundings", terrain_source: "Mock project data" },
    wind_results: { Vz: speed, Pz_kN_m2: 0.9, reduction_factor: 1 },
    design_pressures: { wall: 0.9, roof: 0.75, windward: 0.9, leeward: 0.6 },
    pressure_coefficients: { wall_00: { windward: 0.8, leeward: -0.5 }, wall_90: { windward: 0.8, leeward: -0.5 }, roof: { windward: -0.7, leeward: -0.5 }, governing_wall_00: 0.8, governing_wall_90: 0.8, governing_roof: -0.7, Cpi: 0.2, H_W: eaveHeight / width, L_W: length / width },
    member_forces: {
      column: { dead_load: 18, wind_load: 14 },
      rafter: { dead_load: 12, wind_load: 10 },
      purlin: { dead_load: 3, wind_load: 4 },
      girt: { dead_load: 2, wind_load: 3 },
    },
    staad_3d: { format: "mock", joints: 24, members: 32 },
    staad_2d: { format: "mock", joints: 8, members: 10 },
  };
}

export function buildPurlinDesign({ designRunId, projectId, processId, boqRunId }) {
  const memberTypes = ["end_bay_purlin", "int_bay_purlin", "sw_end_bay_girt", "ew_end_bay_girt"];
  const members = memberTypes.map((member_type, index) => ({
    member_type,
    section_designation: index < 2 ? "Z200x2.0" : "C200x2.0",
    status: "pass",
    all_pass: true,
    total_weight_kg: 620 + index * 95,
    span_m: 6,
    spacing_mm: 1500,
    weight_kg_m: 5.8,
    quantity: 24 + index * 4,
    stress_passes: true,
    stress_unity: 0.72,
    shear_passes: true,
    tau_v_mpa: 68,
    fv_allowable_mpa: 150,
    deflection_passes: true,
    delta_actual_mm: 12,
    delta_allowable_mm: 24,
    axial_applicable: false,
    web_crippling_passes: true,
    actual_reaction_kn: 8,
    pmax_kn: 18,
    web_depth_passes: true,
    web_bending_passes: true,
    flat_width_passes: true,
    combined_shear_bending_passes: true,
    inputs_snapshot: { span_m: 6, number_of_spans: 3, spacing_mm: 1500, number_of_sag_rods: 2, structural_model: "continuous" },
    design_info: { governing_load_case: "DL + WL", section: index < 2 ? "Z200x2.0" : "C200x2.0", px: 2.4, py: 0.3, weight_per_m: 5.8, total_weight: 620 + index * 95, iterations: 4 },
    checks: { bending_stress_unity: 0.72, shear_stress: 0.38, deflection: 0.64, web_crippling: 0.45 },
    inputs: { span_m: 6, roof_slope: 1 / 10, spacing_mm: 1500 },
  }));
  return {
    design_run_id: designRunId,
    project_id: projectId,
    process_id: processId,
    boq_run_id: boqRunId,
    status: "completed",
    all_members_pass: true,
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
    total_weight_kg: members.reduce((sum, item) => sum + item.total_weight_kg, 0),
    members,
    standards_referenced: ["IS 875", "IS 801", "IS 800"],
    manual_overrides: {},
  };
}

export function buildDes({ desRunId, projectId, processId }) {
  const categories = [
    { label: "Primary steel", total_weight_mt: 8.42, percent_of_grand_total: 58.1, line_items: [{ row_label: "Main frame columns", nos: 16, unit_weight: 32, unit_weight_uom: "kg/m", f1: 1, f2: 9, length_m: 9, total_qty_kg: 4608, weight_mt: 4.608 }, { row_label: "Main frame rafters", nos: 16, unit_weight: 28, unit_weight_uom: "kg/m", f1: 1, f2: 8, length_m: 8, total_qty_kg: 3584, weight_mt: 3.584 }] },
    { label: "Cold-formed steel", total_weight_mt: 6.08, percent_of_grand_total: 41.9, line_items: [{ row_label: "Purlins and girts", nos: 120, unit_weight: 5.8, unit_weight_uom: "kg/m", f1: 1, f2: 8.75, length_m: 8.75, total_qty_kg: 6090, weight_mt: 6.09 }] },
  ];
  return {
    des_run_id: desRunId,
    project_id: projectId,
    process_id: processId,
    status: "completed",
    created_at: new Date().toISOString(),
    building_areas: { roof_area_m2: 1800, wall_area_m2: 1728, mezzanine_area_m2: 240, total_building_area_m2: 3768 },
    breakup: {
      primary_total_mt: 8.42,
      secondary_total_mt: 4.12,
      sheeting_total_mt: 1.96,
      grand_total_mt: 14.5,
      steel_per_m2_kg: 3.8,
      categories,
    },
  };
}

export function seedDepartments() {
  const definitions = [
    ["d-req", "Requirements", "Client inputs and scope confirmation"],
    ["d-sales", "Sales", "Commercial coordination"],
    ["d-eng", "Engineering Design", "Structural design and calculations"],
    ["d-detail", "Detail Engineering", "Fabrication drawings and details"],
    ["d-proc", "Procurement", "Material planning and purchasing"],
    ["d-fab", "Fabrication", "Shop fabrication workflow"],
    ["d-erect", "Erection", "Site installation and handover"],
  ];
  const departments = definitions.map(([department_id, dept_name, dept_description], index) => ({
    department_id, dept_name, dept_description, tags: [], status: "active", order: index + 1,
  }));
  const stageNames = ["Input review", "Engineering calculations", "Internal review", "Client approval"];
  const stages = departments.flatMap((department) => stageNames.map((stage_name, index) => ({
    stage_id: `${department.department_id}-s${index + 1}`,
    department_id: department.department_id,
    stage_name,
    stage_description: `${stage_name} for ${department.dept_name.toLowerCase()}.`,
    status: "active",
    order: index + 1,
    tags: [],
  })));
  const audits = [{
    audit_id: "audit-seed-1",
    action: "create",
    department_id: "d-eng",
    department_name: "Engineering Design",
    changed_by_name: "Dev User",
    timestamp: new Date(Date.now() - 86400000).toISOString(),
    changes: { before: {}, after: { dept_name: "Engineering Design" } },
  }];
  return { departments, stages, audits };
}
