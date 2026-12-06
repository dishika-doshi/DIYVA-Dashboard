// services/departmentsApi.js
import axios from "axios";
import { backendUrl } from "../Utils/constant";

const BASE_URL = `${backendUrl}/dept`;

// Straightforward helper to inject the Bearer token
const authAxios = () => {
  const token = localStorage.getItem("token"); // adjust to your storage
  return axios.create({
    baseURL: BASE_URL,
    headers: { Authorization: `Bearer ${token}` },
  });
};

export const getDepartments = (status = "active") =>
  status === "archived"
    ? authAxios().get("/get-departments?status=archived")
    : authAxios().get("/get-departments"); // GET

export const createDepartment = (payload) =>
  authAxios().post("/create-department", payload); // POST

export const updateDepartment = (id, payload) =>
  authAxios().patch(`/update-department/${id}`, payload); // PATCH

export const updateDepartmentOrder = (orderedIds) =>
  authAxios().patch("/update-department-order", orderedIds); // PATCH
