// The table: four real things, one for each trade, and what each vendor said about itself.
// A line joins two things when their vendors clash, with the size of the gap on it.
import { sayClock } from "../checker/clash-checker.js";
import { h } from "./rulers.js";

const NS = "http://www.w3.org/2000/svg";
// Where each thing lies in the wide and in the tall photograph, in percent.
const THINGS = {
  hall: { x: 14.7, y: 35, tall: 34.9, art: "key", alt: "The hall's brass key" },
  caterer: { x: 38.9, y: 33, tall: 50.9, art: "leaf", alt: "Rice on the caterer's banana leaf" },
  decorator: { x: 62.5, y: 32, tall: 68.3, art: "garland", alt: "The decorator's jasmine garland" },
  photographer: { x: 88, y: 35, tall: 84.3, art: "lens", alt: "The photographer's lens" },
};

/** The first vendor of each trade gets that trade's thing. */
function placed(desk) {
  return Object.keys(THINGS).map((trade) => ({ ...THINGS[trade], trade, vendor: desk.vendors.find((vendor) => vendor.trade === trade) })).filter((thing) => thing.vendor);
}

function sayShort(desk, vendor) {
  const times = desk.times(vendor);
  const clock = (minute) => sayClock(minute).replace(" the day before", "");
  const lines = [];
  if (vendor.provides.seats !== undefined) lines.push(`Seats ${vendor.provides.seats}`);
  if (times.opens !== undefined) lines.push(`Opens at ${clock(times.opens)}`);
  if (vendor.needs.minGuests !== undefined) lines.push(`At least ${vendor.needs.minGuests} plates`);
  if (times.wantsStage !== undefined) lines.push(`Needs the stage at ${clock(times.wantsStage)}`);
  if (times.setupStart !== undefined && times.wantsStage === undefined) lines.push(`Sets up from ${clock(times.setupStart)}`);
  if (vendor.trade === "decorator" && times.setupEnd !== undefined) lines.push(`Done at ${clock(times.setupEnd)}`);
  return lines.slice(0, 2);
}

export function picturesOf(ids, desk) {
  return ids.map((id) => THINGS[desk.vendors.find((vendor) => vendor.id === id)?.trade]).filter(Boolean).slice(0, 2)
    .map(({ art, alt }) => h("img", { src: `art/${art}.webp`, width: 440, height: 440, alt, loading: "lazy" }));
}

export function drawTable(desk, report, busy) {
  const things = placed(desk);
  const answered = desk.answered();
  const asking = busy.size > 0;
  document.querySelector("#table").classList.toggle("asking", asking);
  document.querySelector("#things").replaceChildren(...things.map(({ vendor, x, tall }) => {
    const terms = answered.find((item) => item.id === vendor.id);
    const state = busy.has(vendor.id) ? "now" : terms ? "said" : "";
    const lines = busy.has(vendor.id) ? ["Asking its website"] : terms ? sayShort(desk, terms) : ["Not asked yet"];
    return h("li", { class: state, style: { "--x": `${x}%`, "--tall": `${tall}%` } }, h("b", {}, vendor.name), lines.map((line) => h("span", {}, line)));
  }));

  const svg = document.querySelector("#thread");
  const lines = [];
  const gaps = [];
  for (const clash of asking ? [] : report.clashes) {
    const [from, to] = clash.vendors.map((id) => things.find((thing) => thing.vendor.id === id)).filter(Boolean).sort((a, b) => a.x - b.x);
    if (!from || !to) continue;
    const wide = to.x - from.x > 30;
    const top = wide ? 18 : 26;
    const [x1, x2] = [from.x + (wide ? -1.6 : 1.6), to.x - 1.2].map((x) => x * 16);
    const line = document.createElementNS(NS, "path");
    const [y1, y2, peak] = [from.y, to.y, top].map((y) => y * 9);
    line.setAttribute("d", `M${x1} ${y1 - 12}V${peak + 26}Q${x1} ${peak} ${x1 + 26} ${peak}H${x2 - 26}Q${x2} ${peak} ${x2} ${peak + 26}V${y2 - 12}`);
    line.setAttribute("pathLength", "1");
    lines.push(line);
    gaps.push(h("a", { href: "#settle", tabIndex: -1, style: { left: `${(x1 + x2) / 32}%`, top: `${top}%` } }, clash.gap || "Clash"));
  }
  const count = report.clashes.length;
  const label = !answered.length ? "No vendor has answered yet." : count ? `${count} ${count === 1 ? "line joins" : "lines join"} the vendors that clash.` : "No line: nothing clashes.";
  // Draw the lines again only when they change, so that they do not start over on every keystroke.
  const key = lines.map((line) => line.getAttribute("d")).join() + gaps.map((gap) => gap.textContent).join();
  if (svg.dataset.key !== key) {
    svg.dataset.key = key;
    svg.replaceChildren(...lines);
    document.querySelector("#gaps").replaceChildren(...gaps);
  }
  svg.setAttribute("aria-label", label);
}
