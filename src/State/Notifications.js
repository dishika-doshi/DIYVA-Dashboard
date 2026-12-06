import { atom } from "recoil";

export const notificationsState = atom({
  key: "notificationsState",
  default: [],
});

export const unreadNotificationsCountState = atom({
  key: "unreadNotificationsCountState",
  default: 0,
});
