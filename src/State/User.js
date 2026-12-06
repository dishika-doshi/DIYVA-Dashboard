// import { jwtDecode } from "jwt-decode";
import { atom } from "recoil";

export const userDetailsState = atom({
  key: "userDetailsState",
  default: {},
});

export const userRoleState = atom({
  key: "userRoleState",
  default: "", // "employee" or "admin" or "superadmin"
});

export const userAccountState = atom({
  key: "userAccountState",
  default: {
    role: "",
    account_type: "",
  },
});

// Add user permissions state
export const userPermissionsState = atom({
  key: "userPermissionsState",
  default: [],
});

export const userTypeState = atom({
  key: "userTypeState",
  default: false, // is platform provider or not
});

export const userIdState = atom({
  key: "userIdState",
  default: null,
});
