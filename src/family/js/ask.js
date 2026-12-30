// Reads vendors' public terms files directly, without any AI. A visitor starts each read.
import { FILE_NAME } from "../checker/vendor-terms.js";

const LIMIT = 64 * 1024;
const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];
// Only a desk that itself runs on this computer may read vendors on this computer.
const runsLocally = () => LOOPBACK.includes(globalThis.location?.hostname);

/** Turn what a person types into the address of a terms file. Throws a plain message. */
export function termsAddress(text) {
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
  } catch {
    throw new Error("That is not a web address. Try one such as https://vendor.example.");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && LOOPBACK.includes(url.hostname) && runsLocally())) throw new Error("Use a web address that starts with https.");
  if (url.username || url.password) throw new Error("Use a web address without a user name or password.");
  url.hash = "";
  if (!url.pathname.endsWith(".json")) url = new URL(FILE_NAME, url.pathname.endsWith("/") ? url : `${url.origin}${url.pathname}/`);
  return url.href;
}

export async function fetchTerms(address) {
  const url = termsAddress(address);
  const host = new URL(url).host;
  let response;
  try {
    response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal: AbortSignal.timeout(12000) });
  } catch {
    throw new Error(`${host} did not answer, or it does not let other websites read its terms.`);
  }
  if (!response.ok) throw new Error(`${host} has no vendor terms at that address (it answered ${response.status}).`);
  const text = await response.text();
  if (text.length > LIMIT) throw new Error(`The file at ${host} is too large to be vendor terms.`);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`The file at ${host} is not vendor terms.`);
  }
}
