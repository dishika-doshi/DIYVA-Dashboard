import { format, formatDistanceToNow, isValid } from "date-fns";

const parse = (value) => {
  const date = value ? new Date(value) : null;
  return date && isValid(date) ? date : null;
};
export const shortDate = (value) => { const d = parse(value); return d ? format(d, "d MMM yyyy") : "—"; };
export const dateTime = (value) => { const d = parse(value); return d ? format(d, "d MMM yyyy, h:mm a") : "—"; };
export const timeAgo = (value) => { const d = parse(value); return d ? formatDistanceToNow(d, { addSuffix: true }) : ""; };
/** For <input type="date">. */
export const inputDate = (value) => { const d = parse(value); return d ? format(d, "yyyy-MM-dd") : ""; };
export const sentence = (text) => {
  const s = String(text || "").replace(/[_-]/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : "";
};
export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const isName = (value) => /^[\p{L}\s.'-]+$/u.test(value.trim());
