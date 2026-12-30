// Draws the vendors' facts on three rulers: the day, the guests and the power.
import { clockToMinutes, sayClock, sayLength } from "../checker/clash-checker.js";

export function h(tag, properties = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(properties)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === "class") element.className = value;
    else if (name === "style") for (const [key, setting] of Object.entries(value)) element.style.setProperty(key, setting);
    else if (name.startsWith("on")) element.addEventListener(name.slice(2), value);
    else if (name in element && name !== "list") element[name] = value;
    else element.setAttribute(name, value === true ? "" : value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

const HOUR = 60;

/** The first and last minute to draw, in whole hours, with room around the event. */
function dayRange(desk, vendors) {
  const start = clockToMinutes(desk.plan.start);
  const minutes = [start - 3 * HOUR, clockToMinutes(desk.plan.end) + 2 * HOUR];
  for (const vendor of vendors) {
    const times = desk.times(vendor);
    for (const key of ["opens", "closes", "setupStart", "packed", "wantsStage"]) if (times[key] !== undefined) minutes.push(times[key]);
  }
  return [Math.floor((Math.min(...minutes) - 20) / HOUR) * HOUR, Math.ceil((Math.max(...minutes) + 20) / HOUR) * HOUR];
}

export function drawDay(place, desk, fresh) {
  const vendors = desk.answered();
  const [from, to] = dayRange(desk, vendors);
  const at = (minute) => `${((Math.min(to, Math.max(from, minute)) - from) / (to - from)) * 100}%`;
  const span = (first, last) => ({ left: at(first), width: `calc(${at(last)} - ${at(first)})` });
  const { plan } = desk;
  const start = clockToMinutes(plan.start);
  const end = clockToMinutes(plan.end);
  const hours = (to - from) / HOUR;
  const step = hours > 30 ? 6 : hours > 20 ? 3 : 2;

  const ticks = h("div", { class: "ticks", "aria-hidden": "true" });
  for (let minute = Math.ceil(from / (step * HOUR)) * step * HOUR; minute <= to; minute += step * HOUR) {
    if (minute === from && at(minute) !== "0%") continue;
    const midnight = minute % 1440 === 0;
    ticks.append(h("span", { class: `tick${midnight ? " midnight" : ""}${(minute / (step * HOUR)) % 2 ? " minor" : ""}${(minute - from) / (to - from) > 0.93 ? " last" : ""}`, style: { left: at(minute) } }, h("b", {}, midnight ? "midnight" : sayClock(minute).replace(/ the day before| the next day|,.*$/g, ""))));
  }
  const bands = h("div", { class: "bands", "aria-hidden": "true" },
    h("div", { class: "band-muhurtham", style: span(start, end) }, h("b", {}, "Muhurtham")),
    plan.mealStart ? h("div", { class: "band-meal", style: span(clockToMinutes(plan.mealStart), clockToMinutes(plan.mealEnd)) }, h("b", {}, "Meal")) : null);

  const halls = vendors.filter((vendor) => vendor.provides.opensBefore !== undefined);
  const opens = halls.length ? Math.max(...halls.map((hall) => desk.times(hall).opens)) : null;
  const closing = vendors.filter((vendor) => vendor.provides.closesAfter !== undefined);
  const closes = closing.length ? Math.min(...closing.map((hall) => desk.times(hall).closes)) : null;
  const decorators = vendors.filter((vendor) => vendor.trade === "decorator" && vendor.needs.setup !== undefined);
  const stageReady = decorators.length ? Math.max(...decorators.map((vendor) => desk.times(vendor).setupEnd)) : null;

  const rows = desk.vendors.map((entry) => {
    const vendor = vendors.find((item) => item.id === entry.id);
    if (!vendor) return h("li", { class: "row waiting" }, h("p", {}, h("b", {}, entry.name), " has not been asked yet."), h("div", { class: "track" }));
    const times = desk.times(vendor);
    const words = [];
    const problems = [];
    const bars = [];
    if (times.opens !== undefined) {
      words.push(`Open from ${sayClock(times.opens)}${times.closes !== undefined ? ` until ${sayClock(times.closes)}` : ""}.`);
      bars.push(h("div", { class: "bar open", style: span(times.opens, times.closes ?? to) }));
    }
    if (times.setupStart !== undefined) {
      words.push(`Sets up from ${sayClock(times.setupStart)} to ${sayClock(times.setupEnd)}.`);
      bars.push(h("div", { class: "bar work", style: span(times.setupStart, times.setupEnd) }));
      if (opens !== null && times.setupStart < opens) {
        bars.push(h("div", { class: "bar over", style: span(times.setupStart, Math.min(opens, times.setupEnd)) }));
        problems.push(`Starts ${sayLength(opens - times.setupStart)} before the doors open.`);
      }
    }
    if (times.packed !== undefined) {
      words.push(`Packed up by ${sayClock(times.packed)}.`);
      bars.push(h("div", { class: "bar pack", style: span(times.over, times.packed) }));
      if (closes !== null && times.packed > closes) {
        bars.push(h("div", { class: "bar over", style: span(Math.max(closes, times.over), times.packed) }));
        problems.push(`Still packing up ${sayLength(times.packed - closes)} after the doors close.`);
      }
    }
    if (times.wantsStage !== undefined) {
      words.push(`Needs the finished stage at ${sayClock(times.wantsStage)}.`);
      if (stageReady !== null && stageReady > times.wantsStage) {
        bars.push(h("div", { class: "bar over", style: span(times.wantsStage, stageReady) }));
        problems.push(`The stage is finished ${sayLength(stageReady - times.wantsStage)} too late.`);
      }
    }
    return h("li", { class: `row${fresh.has(vendor.id) ? " fresh" : ""}` },
      h("p", {}, h("b", {}, entry.name), ` ${words.join(" ") || "Gave no times."} `, problems.length ? h("strong", {}, problems.join(" ")) : null),
      h("div", { class: "track", "aria-hidden": "true" }, bars));
  });
  place.replaceChildren(h("div", { class: "day-scale" }, ticks, bands, h("ul", {}, rows)));
  hangSky(place, (SUNRISE - from) / (to - from));
}

// The sky behind the day is one photograph of one night. The sun comes up in it at this
// share of its width, and in Chennai in February at about this minute of the day.
const SUN_IN_PICTURE = 0.5;
const SUNRISE = 6 * HOUR + 32;
let sunAt = 0.5;

/** Place the photograph so that its sunrise stands at the hour of the sunrise. */
export function hangSky(place, share = sunAt) {
  sunAt = share;
  const section = place.closest("section");
  const box = section.getBoundingClientRect();
  const scale = place.getBoundingClientRect();
  if (!box.width) return;
  const sun = scale.left - box.left + share * scale.width;
  const width = Math.max(sun / SUN_IN_PICTURE, (box.width - sun) / (1 - SUN_IN_PICTURE), box.height * 2);
  section.style.setProperty("--sky-width", `${Math.ceil(width)}px`);
  section.style.setProperty("--sky-left", `${Math.round(sun - width * SUN_IN_PICTURE)}px`);
}

export function guestScale(desk) {
  const vendors = desk.answered();
  let top = 600;
  for (const vendor of vendors) top = Math.max(top, (vendor.provides.seats ?? 0) * 1.2, (vendor.needs.minGuests ?? 0) * 1.25);
  if (desk.plan.guests > top) top = desk.plan.guests;
  return Math.ceil(top / 100) * 100;
}

export function drawGuests(place, desk) {
  const vendors = desk.answered();
  const top = guestScale(desk);
  const at = (count) => `${(Math.min(count, top) / top) * 100}%`;
  const halls = vendors.filter((vendor) => vendor.provides.seats !== undefined);
  const cooks = vendors.filter((vendor) => vendor.needs.minGuests !== undefined);
  const parts = [];
  for (const hall of halls) parts.push(h("div", { class: "count seats", style: { width: at(hall.provides.seats) } }, h("span", {}, `${hall.name} seats up to ${hall.provides.seats}`)));
  for (const cook of cooks) parts.push(h("div", { class: "count plates", style: { "margin-left": at(cook.needs.minGuests) } }, h("span", {}, `${cook.name} from ${cook.needs.minGuests}`)));
  const seats = halls.length ? Math.min(...halls.map((hall) => hall.provides.seats)) : null;
  const least = cooks.length ? Math.max(...cooks.map((cook) => cook.needs.minGuests)) : null;
  if (seats !== null && least !== null && least > seats) parts.push(h("div", { class: "no-mans-land", style: { left: at(seats), width: `calc(${at(least)} - ${at(seats)})` } }));
  if (!parts.length) parts.push(h("p", { class: "empty" }, "The hall and the caterer have not been asked yet."));
  place.replaceChildren(...parts);
  return seats !== null && least !== null && least > seats
    ? `No guest count suits both: the hall stops at ${seats} and the caterer starts at ${least}.` : "";
}

export function drawPower(place, desk) {
  const vendors = desk.answered();
  const users = vendors.filter((vendor) => vendor.needs.powerKw);
  const hall = vendors.filter((vendor) => vendor.provides.powerKw !== undefined).sort((a, b) => a.provides.powerKw - b.provides.powerKw)[0];
  if (!users.length && !hall) {
    place.replaceChildren(h("p", { class: "empty" }, "Nobody has said how much power they need yet."));
    return "";
  }
  const total = Math.round(users.reduce((sum, vendor) => sum + vendor.needs.powerKw, 0) * 10) / 10;
  const limit = hall?.provides.powerKw ?? total;
  const top = Math.max(total, limit) * 1.06;
  place.replaceChildren(
    h("div", { class: total > limit ? "load too-much" : "load" }, users.map((vendor) => h("div", { style: { width: `${(vendor.needs.powerKw / top) * 100}%` }, title: `${vendor.name}, ${vendor.needs.powerKw} kW` }, String(vendor.needs.powerKw)))),
    hall ? h("div", { class: "limit", style: { left: `${(limit / top) * 100}%` } }) : "");
  const parts = users.map((vendor) => `${vendor.name} ${vendor.needs.powerKw}`).join(", ");
  return `${parts ? `${parts}. Together ${total} kW.` : ""} ${hall ? `${hall.name} has ${limit} kW.` : "The hall has not said how much it has."}`.trim();
}
