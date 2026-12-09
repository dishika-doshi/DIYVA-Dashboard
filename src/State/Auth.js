
import { atom } from "recoil";

export const AuthenticateState = atom({
  key: "AuthenticateState",
  default: {
    token: localStorage.getItem("token") || null,
    isLogedIn: Boolean(localStorage.getItem("token")),
  },
});
