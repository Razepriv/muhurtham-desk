// What this vendor says about one wedding day, worked out from its own terms. The page's
// form, the page's assistant and other sites' assistants all use these functions, so they
// all give the same answer.
import { readPlan, sayClock, sayDate, sayLength, timesFor } from "./checker/clash-checker.js";

const words = (list) => list.map((word) => word.replaceAll("-", " ")).join(", ");

/** Say every term as a plain sentence, without a date. */
export function sayTerms(terms) {
  const { provides, needs } = terms;
  const lines = [];
  const add = (label, text) => lines.push({ label, text });
  if (provides.opensBefore !== undefined) add("Doors open", `${sayLength(provides.opensBefore)} before the muhurtham`);
  if (provides.closesAfter !== undefined) add("Doors close", `${sayLength(provides.closesAfter)} after the event ends`);
  if (provides.seats !== undefined) add("Seats", `${provides.seats} guests`);
  if (provides.diningSeats !== undefined) add("Dining hall", `${provides.diningSeats} guests in one sitting`);
  if (provides.powerKw !== undefined) add("Power", `${provides.powerKw} kW for all your vendors together`);
  if (provides.forbids?.length) add("Not allowed", words(provides.forbids));
  if (needs.setup !== undefined) add("Set-up", `${sayLength(needs.setup)}${needs.readyBefore ? `, finished ${sayLength(needs.readyBefore)} before the muhurtham` : ", up to the muhurtham"}`);
  if (needs.stageBefore !== undefined) add("Finished stage", `needed ${sayLength(needs.stageBefore)} before the muhurtham`);
  if (needs.minGuests !== undefined) add("Smallest order", `${needs.minGuests} plates`);
  if (needs.maxGuests !== undefined) add("Largest order", `${needs.maxGuests} plates`);
  if (needs.sitting !== undefined) add("One sitting", sayLength(needs.sitting));
  if (needs.powerKw !== undefined) add("Power needed", `${needs.powerKw} kW`);
  if (needs.packdown !== undefined) add("Packing up", sayLength(needs.packdown));
  if (needs.brings?.length) add("We bring", words(needs.brings));
  return lines;
}

/**
 * Answer for one day. Returns {ok: false, reason, field} when the question is incomplete.
 * Otherwise it says whether the vendor is free, whether the guest count suits it, and the
 * clock times it needs.
 */
export function answerDay(terms, question) {
  const { date, guests, start } = question || {};
  const read = readPlan({ date, guests, start, end: "23:59" });
  if (!read.ok) return read;
  const { provides, needs } = terms;
  const times = timesFor(read.plan, terms);
  const free = !terms.unavailable.includes(date);
  const problems = [];
  const facts = [];
  if (!free) problems.push(`We are already booked on ${sayDate(date)}.`);
  if (provides.seats !== undefined && guests > provides.seats) problems.push(`We seat ${provides.seats}, so ${guests - provides.seats} guests would have no seat.`);
  if (needs.minGuests !== undefined && guests < needs.minGuests) problems.push(`Our smallest order is ${needs.minGuests} plates, ${needs.minGuests - guests} more than your guests.`);
  if (needs.maxGuests !== undefined && guests > needs.maxGuests) problems.push(`We serve ${needs.maxGuests} guests at most.`);
  if (times.opens !== undefined) facts.push(`We open at ${sayClock(times.opens)}.`);
  if (times.setupStart !== undefined) facts.push(`We start setting up at ${sayClock(times.setupStart)} and finish at ${sayClock(times.setupEnd)}.`);
  if (times.wantsStage !== undefined) facts.push(`We need the finished stage at ${sayClock(times.wantsStage)}.`);
  for (const { label, text } of sayTerms(terms)) {
    if (!["Doors open", "Set-up", "Finished stage"].includes(label)) facts.push(`${label}: ${text}.`);
  }
  return {
    ok: true, vendor: terms.name, demo: terms.demo, dateInWords: sayDate(date), free,
    suitsYourDay: problems.length === 0, problems, facts,
    note: "Nothing is booked. This checks only our own terms, not your other vendors.",
    page: terms.page,
  };
}

export const DAY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["date", "guests", "start"],
  properties: {
    date: { type: "string", format: "date", description: "Wedding date as YYYY-MM-DD, from the request." },
    guests: { type: "integer", minimum: 0, maximum: 1000000, description: "Number of guests, from the request." },
    start: { type: "string", minLength: 1, maxLength: 10, description: "Start of the muhurtham as HH:MM in 24-hour time, from the request." },
  },
};

const today = () => new Date().toLocaleDateString("en-CA");

export const ACTIONS = {
  check_day: {
    description: "Check one wedding day against our own terms: whether we are free, whether the guest count suits us, the clock times we need, and every limit. Call it whenever a request gives a date, a guest count and a start time. If one is missing, ask for it. Changes nothing.",
    inputSchema: DAY_SCHEMA,
    run: (terms, args) => answerDay(terms, args),
  },
  read_terms: {
    description: "Read all our terms in plain words, the dates we are booked, today's date and our page's address. Call it when a request gives no full day to check. Changes nothing.",
    inputSchema: { type: "object", additionalProperties: false, properties: {} },
    run: (terms) => ({
      vendor: terms.name, demo: terms.demo, today: `${today()}, ${sayDate(today())}`,
      terms: sayTerms(terms).map(({ label, text }) => `${label}: ${text}.`),
      bookedDates: terms.unavailable.map((date) => `${date}, ${sayDate(date)}`), page: terms.page,
    }),
  },
};
