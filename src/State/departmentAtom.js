import { atom } from "recoil";

// Filled from the backend by the Departments page.
export const departmentState = atom({
  key: "departmentState",
  default: [],
});
