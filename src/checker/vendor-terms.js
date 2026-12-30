// Vendor terms: one small public file in which a vendor says what it provides and what it
// needs on an event day. Any vendor can publish one next to its website. The clash checker
// reads nothing else. The format is described in docs/vendor-terms.md.

export const FORMAT = "vendor-terms/0.1";
export const FILE_NAME = "vendor-terms.json";

const MINUTES = { type: "integer", min: 0, max: 7 * 24 * 60 };
const PEOPLE = { type: "integer", min: 0, max: 100000 };
const POWER = { type: "number", min: 0, max: 10000 };
const WORDS = { type: "words" };

// What a vendor makes available to the others. Usually the hall.
export const PROVIDES = {
  opensBefore: { ...MINUTES, label: "Doors open before the ceremony" },
  closesAfter: { ...MINUTES, label: "Doors close after the event ends" },
  seats: { ...PEOPLE, label: "Seats" },
  diningSeats: { ...PEOPLE, label: "Dining seats in one sitting" },
  powerKw: { ...POWER, label: "Power available" },
  forbids: { ...WORDS, label: "Not allowed" },
};

// What a vendor needs from the day, from the family or from the other vendors.
export const NEEDS = {
  setup: { ...MINUTES, label: "Set-up time" },
  readyBefore: { ...MINUTES, label: "Finishes before the ceremony" },
  packdown: { ...MINUTES, label: "Packing-up time" },
  minGuests: { ...PEOPLE, label: "Minimum guests" },
  maxGuests: { ...PEOPLE, label: "Most guests" },
  powerKw: { ...POWER, label: "Power needed" },
  stageBefore: { ...MINUTES, label: "Needs the finished stage before the ceremony" },
  sitting: { ...MINUTES, label: "Time for one dining sitting" },
  brings: { ...WORDS, label: "Brings" },
};

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

function cleanText(value, limit) {
  if (typeof value !== "string") return "";
  // Control and direction-changing characters could disguise a name on the board.
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
}

function readGroup(group, fields, name, problems) {
  const out = {};
  if (group === undefined) return out;
  if (!isObject(group)) {
    problems.push(`"${name}" must be an object.`);
    return out;
  }
  for (const [key, value] of Object.entries(group)) {
    const rule = Object.hasOwn(fields, key) ? fields[key] : null;
    // A newer version of the format may add fields. Skip what this version does not know.
    if (!rule) continue;
    if (rule.type === "words") {
      if (!Array.isArray(value) || value.length > 20 || value.some((word) => typeof word !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(word))) {
        problems.push(`"${name}.${key}" must be a list of lower-case words such as "open-flame".`);
      } else {
        out[key] = [...new Set(value)];
      }
      continue;
    }
    const whole = rule.type !== "integer" || Number.isInteger(value);
    if (typeof value !== "number" || !Number.isFinite(value) || !whole || value < rule.min || value > rule.max) {
      problems.push(`"${name}.${key}" must be a ${rule.type === "integer" ? "whole number" : "number"} from ${rule.min} to ${rule.max}.`);
    } else {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Check one vendor's terms and return a clean copy.
 * Returns {ok: true, terms} or {ok: false, problems}. Unknown fields are dropped, and a
 * known field with a bad value is a problem, never a guess.
 */
export function readTerms(raw) {
  const problems = [];
  if (!isObject(raw)) return { ok: false, problems: ["The terms must be a JSON object."] };
  if (raw.format !== FORMAT) problems.push(`"format" must be "${FORMAT}".`);
  const id = typeof raw.id === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(raw.id) ? raw.id : "";
  if (!id) problems.push("\"id\" must be a short lower-case name such as \"caterer\".");
  const name = cleanText(raw.name, 60);
  if (!name) problems.push("\"name\" is missing.");
  const trade = cleanText(raw.trade, 30).toLowerCase();
  if (!trade) problems.push("\"trade\" is missing, such as \"hall\" or \"caterer\".");
  let page = "";
  if (raw.page !== undefined) {
    try {
      const url = new URL(raw.page);
      if (!["https:", "http:"].includes(url.protocol)) throw new Error("scheme");
      page = url.href;
    } catch {
      problems.push("\"page\" must be a full web address.");
    }
  }
  let unavailable = [];
  if (raw.unavailable !== undefined) {
    if (!Array.isArray(raw.unavailable) || raw.unavailable.length > 1000 || !raw.unavailable.every(isDate)) {
      problems.push("\"unavailable\" must be a list of dates such as \"2027-02-21\".");
    } else {
      unavailable = [...new Set(raw.unavailable)].sort();
    }
  }
  const provides = readGroup(raw.provides, PROVIDES, "provides", problems);
  const needs = readGroup(raw.needs, NEEDS, "needs", problems);
  if (needs.minGuests !== undefined && needs.maxGuests !== undefined && needs.minGuests > needs.maxGuests) {
    problems.push("\"needs.minGuests\" is higher than \"needs.maxGuests\".");
  }
  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    terms: {
      format: FORMAT, id, name, trade, page,
      demo: raw.demo === true,
      updated: isDate(raw.updated) ? raw.updated : "",
      // Without a list, the checker says that it does not know if the vendor is free.
      knowsDates: raw.unavailable !== undefined && raw.knowsDates !== false,
      unavailable, provides, needs,
    },
  };
}

/** Apply what a vendor agreed to later, such as opening earlier. The original stays unchanged. */
export function applyAgreements(terms, agreements) {
  const copy = structuredClone(terms);
  copy.agreed = {};
  for (const { vendor, field, value } of agreements || []) {
    if (vendor !== terms.id) continue;
    const [group, key] = String(field).split(".");
    if (!["provides", "needs"].includes(group)) continue;
    const known = group === "provides" ? PROVIDES : NEEDS;
    if (!Object.hasOwn(known, key)) continue;
    copy.agreed[field] = { before: copy[group][key] ?? null };
    copy[group][key] = value;
  }
  return copy;
}
