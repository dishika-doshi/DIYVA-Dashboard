
import { atom } from "recoil";
import { hasOpenOrganization } from "../Services/authSession";

export const AuthenticateState = atom({
  key: "AuthenticateState",
  default: {
    token: hasOpenOrganization() ? localStorage.getItem("token") : null,
    isLogedIn: hasOpenOrganization(),
  },
});
