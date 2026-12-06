import { env } from "../Config/env";

const hostname = window.location.hostname;

export const isProduction = hostname === "dashboard.diyprefab.com";

// URL list — all values come from environment variables (see .env.example).
export const backendUrl = env.apiBaseUrl;
export const authServiceUrl =
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  "https://17p5cddp-8001.inc1.devtunnels.ms/v1";
export const socketUrl = env.socketUrl;


// export const n8n_webhook = isProduction
//   ? "https://automation.diyprefab.com/webhook/b5a2bbba-8fa0-4525-950c-609fcdfdac1f/chat"
//   : "https://automation.diyprefab.com/webhook/f729e7cc-2031-4142-a9b8-ffe73bff1004/chat";

export const file_server_url = env.fileServerUrl;

// Public OAuth client IDs (not secrets). VITE_GOOGLE_CLIENT_ID overrides them.
export const google_client_id =
  env.googleClientId ||
  (isProduction
    ? "44396237835-59q6p9gcqh83kp75g9ki8enfntqo5rp1.apps.googleusercontent.com"
    : "408164360007-5sq8gltev26pvnl222toqujgfandfnn2.apps.googleusercontent.com");

export const apikey_getPincodeData = import.meta.env.VITE_PINCODE_API_KEY;
export const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

export const account_type = {
  platform_provider: "platform_provider",
  partner: "partner",
  customer: "customer",
};

export const requirement_gathering_id = import.meta.env
  .VITE_REQUIREMENT_GATHERING_ID;

// Country code data with flags
export const countryCodes = [
  { code: "1", name: "United States", flag: "🇺🇸" },
  { code: "91", name: "India", flag: "🇮🇳" },
  { code: "44", name: "United Kingdom", flag: "🇬🇧" },
  { code: "33", name: "France", flag: "🇫🇷" },
  { code: "49", name: "Germany", flag: "🇩🇪" },
  { code: "61", name: "Australia", flag: "🇦🇺" },
  { code: "81", name: "Japan", flag: "🇯🇵" },
  { code: "82", name: "South Korea", flag: "🇰🇷" },
  { code: "86", name: "China", flag: "🇨🇳" },
  { code: "971", name: "UAE", flag: "🇦🇪" },
];

export const PIPELINES = [
  {
    label: "Buyers pipeline",
    displayOrder: 0,
    id: "default",
    stages: [
      {
        label: "QRF Received",
        displayOrder: 0,
        metadata: {
          isClosed: "false",
          probability: "0.05",
        },
        id: "1644151538",
        createdAt: "2025-06-25T09:34:01.046Z",
        updatedAt: "2025-07-25T09:20:27.617Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Go / No-Go Review",
        displayOrder: 1,
        metadata: {
          isClosed: "false",
          probability: "0.15",
        },
        id: "1644151539",
        createdAt: "2025-06-25T09:34:01.046Z",
        updatedAt: "2025-07-25T09:20:27.617Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Preliminary GA & Budget Quote Sent",
        displayOrder: 2,
        metadata: {
          isClosed: "false",
          probability: "0.3",
        },
        id: "1644151540",
        createdAt: "2025-06-25T09:34:01.046Z",
        updatedAt: "2025-07-25T09:20:27.617Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Technical Clarifications",
        displayOrder: 3,
        metadata: {
          isClosed: "false",
          probability: "0.45",
        },
        id: "1644151541",
        createdAt: "2025-06-25T09:34:01.046Z",
        updatedAt: "2025-07-25T09:20:27.617Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Final BOQ & Commercial Offer Sent",
        displayOrder: 4,
        metadata: {
          isClosed: "false",
          probability: "0.65",
        },
        id: "1644151542",
        createdAt: "2025-06-25T09:34:01.046Z",
        updatedAt: "2025-07-25T09:20:27.617Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Negotiation / Value Engineering",
        displayOrder: 5,
        metadata: {
          isClosed: "false",
          probability: "0.75",
        },
        id: "1644151543",
        createdAt: "2025-06-25T09:34:01.046Z",
        updatedAt: "2025-07-25T09:20:27.617Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Purchase Order Received",
        displayOrder: 6,
        metadata: {
          isClosed: "true",
          probability: "1.0",
        },
        id: "1644151544",
        createdAt: "2025-06-25T09:34:01.046Z",
        updatedAt: "2025-07-25T09:20:27.617Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Closed lost",
        displayOrder: 7,
        metadata: {
          isClosed: "true",
          probability: "0.0",
        },
        id: "1644151545",
        createdAt: "2025-06-25T09:34:01.046Z",
        updatedAt: "2025-07-25T09:20:27.617Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
    ],
    createdAt: "1970-01-01T00:00:00Z",
    updatedAt: "2025-07-25T09:20:27.617Z",
    archived: false,
  },
  {
    label: "Pipeline",
    displayOrder: 1,
    id: "1104021234",
    stages: [
      {
        label: "Appointment Scheduled",
        displayOrder: 0,
        metadata: {
          isClosed: "false",
          probability: "0.2",
        },
        id: "1746525907",
        createdAt: "2025-07-25T15:03:04.596Z",
        updatedAt: "2025-07-25T15:03:04.596Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Qualified To Buy",
        displayOrder: 1,
        metadata: {
          isClosed: "false",
          probability: "0.4",
        },
        id: "1746525908",
        createdAt: "2025-07-25T15:03:04.596Z",
        updatedAt: "2025-07-25T15:03:04.596Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Presentation Scheduled",
        displayOrder: 2,
        metadata: {
          isClosed: "false",
          probability: "0.6",
        },
        id: "1746525909",
        createdAt: "2025-07-25T15:03:04.596Z",
        updatedAt: "2025-07-25T15:03:04.596Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Decision Maker Bought-In",
        displayOrder: 3,
        metadata: {
          isClosed: "false",
          probability: "0.8",
        },
        id: "1746525910",
        createdAt: "2025-07-25T15:03:04.596Z",
        updatedAt: "2025-07-25T15:03:04.596Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Contract Sent",
        displayOrder: 4,
        metadata: {
          isClosed: "false",
          probability: "0.9",
        },
        id: "1746525911",
        createdAt: "2025-07-25T15:03:04.596Z",
        updatedAt: "2025-07-25T15:03:04.596Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Closed Won",
        displayOrder: 5,
        metadata: {
          isClosed: "true",
          probability: "1.0",
        },
        id: "1746525912",
        createdAt: "2025-07-25T15:03:04.596Z",
        updatedAt: "2025-07-25T15:03:04.596Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
      {
        label: "Closed Lost",
        displayOrder: 6,
        metadata: {
          isClosed: "true",
          probability: "0.0",
        },
        id: "1746525913",
        createdAt: "2025-07-25T15:03:04.596Z",
        updatedAt: "2025-07-25T15:03:04.596Z",
        writePermissions: "CRM_PERMISSIONS_ENFORCEMENT",
        archived: false,
      },
    ],
    createdAt: "2025-07-25T15:03:04.596Z",
    updatedAt: "2025-07-25T15:03:04.596Z",
    archived: false,
  },
];

// Initial sample data with createdAt
export const initialDeals = [
  {
    id: 1,
    name: "Enterprise Software Deal",
    pipelineId: "default",
    stageId: "1644151540",
    amount: 50000,
    description: "Company-wide software license",
    closingDate: "2023-12-15",
    owner: "John Smith",
    customer: "First Customer",
    createdAt: "2023-10-01T08:30:00Z",
  },
  {
    id: 2,
    name: "Cloud Services Contract",
    pipelineId: "default",
    stageId: "1644151543",
    amount: 25000,
    description: "Annual cloud hosting package",
    closingDate: "2023-11-30",
    owner: "Sarah Johnson",
    customer: "First Customer",
    createdAt: "2023-09-15T14:45:00Z",
  },
  {
    id: 3,
    name: "New Customer Onboarding",
    pipelineId: "1104021234",
    stageId: "1746525909",
    amount: 15000,
    description: "New customer implementation",
    closingDate: "2023-12-20",
    owner: "Mike Thompson",
    customer: "Second Customer",
    createdAt: "2023-10-10T11:20:00Z",
  },
];

export const FILE_WORKFLOWS = {
  QRF: {
    name: "QRF",
    displayName: "Quantity Requirements Form",
    color: "blue",
    icon: "📋",
    acceptedFormats: [".pdf", ".doc", ".docx", ".xls", ".xlsx"],
    fields: [
      { name: "Project Name", value: "", required: true },
      { name: "Customer Name", value: "", required: true },
      { name: "Height (m)", value: "", required: true, type: "number" },
      { name: "Width (m)", value: "", required: true, type: "number" },
      { name: "Length (m)", value: "", required: true, type: "number" },
      { name: "Load Requirements", value: "", required: true },
      { name: "Material Specification", value: "", required: false },
      { name: "Delivery Date", value: "", required: true, type: "date" },
      { name: "Contact Email", value: "", required: true, type: "email" },
      {
        name: "Additional Notes",
        value: "",
        required: false,
        type: "textarea",
      },
    ],
    workflow: [
      "Upload QRF",
      "Extract Data",
      "Human Verify",
      "Show Changes",
      "Pre-STAAD Output",
    ],
    nextSteps: ["STAAD", "BOQ"],
  },
  STAAD: {
    name: "STAAD",
    displayName: "STAAD Analysis",
    color: "green",
    icon: "🏗️",
    acceptedFormats: [".std", ".anl", ".pdf", ".doc", ".docx"],
    fields: [
      { name: "Structure Type", value: "", required: true },
      { name: "Material Grade", value: "", required: true },
      { name: "Load Requirements", value: "", required: true },
      { name: "Safety Factors", value: "", required: true },
      { name: "Analysis Type", value: "", required: true },
      { name: "Design Code", value: "", required: true },
      { name: "Wind Load", value: "", required: false },
      { name: "Seismic Load", value: "", required: false },
    ],
    workflow: [
      "Upload STAAD",
      "Extract Data",
      "Human Verify",
      "Show Changes",
      "Pre-STAAD Output",
    ],
    nextSteps: ["BOQ"],
  },
  BOQ: {
    name: "BOQ",
    displayName: "Bill of Quantities",
    color: "purple",
    icon: "💰",
    acceptedFormats: [".xls", ".xlsx", ".csv", ".pdf"],
    fields: [
      { name: "Project Name", value: "", required: true },
      { name: "Total Amount", value: "", required: true, type: "number" },
      { name: "Currency", value: "USD", required: true },
      { name: "Payment Terms", value: "", required: true },
      { name: "Validity Period", value: "", required: true },
      { name: "Tax Rate (%)", value: "", required: false, type: "number" },
      { name: "Discount (%)", value: "", required: false, type: "number" },
    ],
    workflow: [
      "Upload BOQ",
      "Extract Data",
      "Human Verify",
      "Show Changes",
      "Proposal Output",
    ],
    nextSteps: ["PROPOSAL"],
  },
  PROPOSAL: {
    name: "PROPOSAL",
    displayName: "Final Proposal",
    color: "indigo",
    icon: "📊",
    acceptedFormats: [".pdf", ".doc", ".docx"],
    fields: [
      { name: "Proposal Title", value: "", required: true },
      { name: "Client Name", value: "", required: true },
      { name: "Proposal Date", value: "", required: true, type: "date" },
      { name: "Validity Period", value: "", required: true },
      { name: "Total Value", value: "", required: true, type: "number" },
      {
        name: "Terms & Conditions",
        value: "",
        required: false,
        type: "textarea",
      },
      {
        name: "Executive Summary",
        value: "",
        required: false,
        type: "textarea",
      },
    ],
    workflow: [
      "Upload Proposal",
      "Final Review",
      "Human Verify",
      "Show Changes",
      "Client Delivery",
    ],
    nextSteps: [],
  },
};

// Status configuration
export const STATUS_CONFIG = {
  pending: { color: "yellow", label: "Pending", icon: "⏳" },
  processing: { color: "blue", label: "Processing", icon: "⚙️" },
  ai_processed: { color: "purple", label: "AI Processed", icon: "🤖" },
  human_validation: { color: "orange", label: "Needs Validation", icon: "👤" },
  confirmed: { color: "green", label: "Confirmed", icon: "✅" },
  error: { color: "red", label: "Error", icon: "❌" },
  completed: { color: "emerald", label: "Completed", icon: "🎉" },
};
