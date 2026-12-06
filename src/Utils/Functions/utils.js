import axios from "axios";
import { format } from "date-fns";
import { jwtDecode } from "jwt-decode";
import { apikey_getPincodeData } from "../constant";

export const generateId = () =>
  Date.now() + "_" + Math.random().toString(16).slice(2);

export const formatDate = (dateStr) =>
  format(new Date(dateStr), "MMM d, yyyy h:mm a");

export const formatDateOnly = (dateStr) =>
  format(new Date(dateStr), "MMM d, yyyy");

// =============================

/**
 * Map country code to IANA timezone and locale
 */
const countryConfig = {
  IN: { timeZone: "Asia/Kolkata", locale: "en-US" },
  US: { timeZone: "America/New_York", locale: "en-US" },
  GB: { timeZone: "Europe/London", locale: "en-GB" },
  FR: { timeZone: "Europe/Paris", locale: "fr-FR" },
  DE: { timeZone: "Europe/Berlin", locale: "de-DE" },
  AU: { timeZone: "Australia/Sydney", locale: "en-AU" },
};

export const formatUTCByCountryCode = (utcDate, countryCode = "IN") => {
  if (!utcDate) return "--";

  const date = new Date(utcDate);
  if (isNaN(date.getTime())) return "--";

  const upperCountry = countryCode.toUpperCase();

  // auto add 5h 30m for India
  if (upperCountry === "IN") {
    date.setHours(date.getHours() + 5);
    date.setMinutes(date.getMinutes() + 30);
  }

  const config = countryConfig[upperCountry] || countryConfig["US"];

  return new Intl.DateTimeFormat(config.locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: config.timeZone,
  }).format(date);
};

// =============================

export const decodeJwt = (token) => {
  try {
    return jwtDecode(token);
  } catch (error) {
    console.error("JWT Decode Error:", error);
    return null;
  }
};

// Utility function for initials
export const getUserInitialsFromName = (fullName) => {
  if (!fullName) return "?";

  // Replace dots/underscores with spaces → then split
  const parts = fullName.trim().replace(/[._]/g, " ").split(" ");

  if (parts.length === 1) {
    return parts[0][0].toUpperCase(); // single name => one letter
  }

  return parts[0][0].toUpperCase() + parts[parts.length - 1][0].toUpperCase();
};

// Utility function to format currency with Lac/Crore
export const formatCurrency_lac_crore = (amount) => {
  if (!amount) return "₹0";

  if (amount >= 10000000) {
    // >= 1 Crore
    const crore = amount / 10000000;
    return `₹${crore.toFixed(crore === Math.floor(crore) ? 0 : 2)}Cr`;
  } else if (amount >= 100000) {
    // >= 1 Lac
    const lac = amount / 100000;
    return `₹${lac.toFixed(lac === Math.floor(lac) ? 0 : 2)}L`;
  } else {
    return `₹${new Intl.NumberFormat("en-IN").format(Math.round(amount))}`;
  }
};

export const getPinCodeData = async (pincode) => {
  try {
    const url = `https://api.data.gov.in/resource/6176ee09-3d56-4a3b-8115-21841576b2f6?api-key=${apikey_getPincodeData}&format=json&filters%5Bpincode%5D=${pincode}`;

    const pinresponse = await axios.get(url);

    console.log(`Response status: ${pinresponse.status}`);

    if (pinresponse.status === 200 && pinresponse.data?.records?.length > 0) {
      const record = pinresponse.data.records[0];

      return {
        city: record.districtname,
        state: record.statename,
        pincode: record.pincode,
        country: "India",
        success: true,
      };
    }

    return { success: false, message: "No records found" };
  } catch (error) {
    console.error("Error fetching pincode data:", error.message);
    return { success: false, message: error.message };
  }
};
