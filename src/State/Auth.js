
import { atom } from "recoil";
import { MOCK_MODE, TEST_MODE } from "../Config/env";

export const DEV_BYPASS_AUTH =
  !TEST_MODE && (MOCK_MODE || import.meta.env.VITE_BYPASS_AUTH === "true");

export const AuthenticateState = atom({
  key: "AuthenticateState",
  default: {
    token: DEV_BYPASS_AUTH
      ? "dev-bypass-token"
      : localStorage.getItem("token") || null,

    isLogedIn: DEV_BYPASS_AUTH
      ? true
      : Boolean(localStorage.getItem("token")),
  },
});
