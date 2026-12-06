import { atom } from "recoil";

export const projectListAtom = atom({
  key: "projectListAtom",
  default: [],
});

export const projectCurrentPageAtom = atom({
  key: "projectCurrentPageAtom",
  default: 1,
});

export const projectLoadingAtom = atom({
  key: "projectLoadingAtom",
  default: false,
});
