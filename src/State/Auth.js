
import { atom } from "recoil";

// Enable authentication bypass when VITE_BYPASS_AUTH=true.
// This works in both local development and Vercel production builds.
export const DEV_BYPASS_AUTH =
  import.meta.env.VITE_BYPASS_AUTH === "true";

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
