import { atom } from "recoil";

export const employeeListAtom = atom({
  key: "employeeListAtom",
  default: [],
});

export const extractBasicEmployeeListAtom = atom({
  key: "extractBasicEmployeeListAtom",
  default: [],
});
