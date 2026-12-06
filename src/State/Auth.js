import { atom } from "recoil";

// DEV ONLY: skip login when VITE_BYPASS_AUTH=true in .env.local (never active in production builds)
export const DEV_BYPASS_AUTH =
  import.meta.env.DEV && import.meta.env.VITE_BYPASS_AUTH === "true";

export const AuthenticateState = atom({
  key: "AuthenticateState",
  default: {
    token: DEV_BYPASS_AUTH ? "dev-bypass-token" : localStorage.getItem("token") || null,
    isLogedIn: DEV_BYPASS_AUTH ? true : localStorage.getItem("token") ? true : false,
  },
});