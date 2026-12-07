import { atom } from "recoil";

export const processListLoadingState = atom({
  key: "processListLoadingState",
  default: false,
});

// Fired on window when the server reports a document status change (Socket.IO).
export const PROCESS_STATUS_EVENT = "diyva:process-status";