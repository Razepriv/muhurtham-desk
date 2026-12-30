// The page. It draws the desk and passes on what the visitor does. It decides nothing:
// desk.js keeps the plan, and checker/ finds the clashes.
import { sayDate } from "../checker/clash-checker.js";
import { FORMAT } from "../checker/vendor-terms.js";
import { fetchTerms } from "./ask.js";
import { DIRECTORY } from "./directory.js";
import { drawDay, drawGuests, drawPower, guestScale, h, hangSky } from "./rulers.js";
import { drawTable, picturesOf } from "./table.js";
import { desk } from "./the-desk.js";

const $ = (selector) => document.querySelector(selector);
const planForm = $("#plan-form");
const errors = new Map();
const busy = new Set();
const fresh = new Set();
const plural = (count, word, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

function showPlan() {
  for (const name of ["date", "start", "end", "mealStart", "mealEnd"]) if (document.activeElement !== planForm.elements[name]) planForm.elements[name].value = desk.plan[name];
  if (document.activeElement !== planForm.guests) planForm.guests.value = desk.plan.guests;
  $("#weekday").textContent = sayDate(desk.plan.date).split(",")[0].split(" ")[0];
}

function showVerdict(report) {
  const answered = desk.answered().length;
  const waiting = desk.waiting().length;
  const verdict = $("#verdict");
  const ask = $("#ask-all");
  const said = waiting ? `${plural(answered, "vendor")} answered, ${waiting} not asked yet.` : `${answered === 1 ? "Your one vendor has" : `All ${WORDS[answered] || answered} vendors have`} answered.`;
  ask.textContent = waiting ? (answered ? `Ask the other ${WORDS[waiting] || waiting}` : `Ask ${waiting === 1 ? "the vendor" : `all ${WORDS[waiting] || waiting} vendors`}`) : "Ask everyone again";
  ask.hidden = desk.vendors.length === 0;
  ask.disabled = busy.size > 0;
  if (!answered) {
    verdict.replaceChildren("");
  } else if (report.clashes.length) {
    verdict.replaceChildren(h("a", { href: "#settle" }, `${plural(report.clashes.length, "clash", "clashes")} to settle`), ` ${said}`);
  } else {
    verdict.replaceChildren(h("b", {}, "Nothing clashes."), ` ${said}${report.unknowns.length ? ` ${plural(report.unknowns.length, "question is", "questions are")} still open.` : ""}`);
  }
  drawTable(desk, report, busy);
}

async function copy(text, button) {
  const before = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Select the text to copy it";
  }
  setTimeout(() => { button.textContent = before; }, 1800);
}

function clashItem(clash) {
  return h("li", { class: "clash" },
    h("div", { class: "pair" }, picturesOf(clash.vendors, desk), clash.gap ? h("p", { class: "gap" }, clash.gap) : null),
    h("h3", {}, clash.title),
    h("div", { class: "facts" },
      clash.facts.map((fact) => h("p", {}, h("b", {}, fact.who), fact.text))),
    h("ul", { class: "fixes" }, clash.fixes.map((fix) => h("li", {},
      h("p", {}, h("b", {}, fix.vendor ? `Ask ${fix.who}` : "Or change your plan"), fix.ask),
      fix.vendor ? h("div", { class: "acts" },
        h("button", { type: "button", onclick: (event) => copy(fix.ask, event.currentTarget) }, "Copy the question"),
        fix.field ? h("button", { type: "button", onclick: () => { desk.markAgreed(clash.id, fix.vendor); $("#settle").focus({ preventScroll: true }); } }, "They said yes") : null) : null))));
}

function showBoard(report) {
  const answered = desk.answered().length;
  const list = report.clashes.map(clashItem);
  $("#settle-title").textContent = !answered ? "Clashes will show here" : report.clashes.length ? `${plural(report.clashes.length, "clash", "clashes")} to settle` : "Nothing clashes";
  $("#clashes").replaceChildren(...list);
  $("#settle-empty").textContent = !answered ? "Ask the vendors first. Then you will see each clash with both facts, and what to ask whom."
    : report.clashes.length ? "" : "Every fact the vendors gave fits together. Ask the open questions below, if there are any.";
  $("#agreed").replaceChildren(...(desk.agreements.length ? [h("h3", {}, "Agreed since"), h("ul", {}, desk.agreements.map((item) => h("li", {}, `${desk.sayAgreement(item)} `, h("button", { type: "button", onclick: () => desk.undoAgreement(item.vendor, item.field) }, "Undo")))), h("p", {}, "This is your own note. The vendor's website still shows its old terms, so ask for it in writing.")] : []));
  $("#open-questions").replaceChildren(...(answered && report.unknowns.length ? [h("h3", {}, "Nobody has said yet"), h("ul", {}, report.unknowns.map((item) => h("li", {}, h("b", {}, item.text), ` ${item.ask}`)))] : []));
  $("#agrees").hidden = !report.agreements.length;
  $("#agrees-title").textContent = `${plural(report.agreements.length, "check")} that ${report.agreements.length === 1 ? "agrees" : "agree"}`;
  $("#agrees-list").replaceChildren(...report.agreements.map((item) => h("li", {}, item.text)));
}

async function ask(id, address) {
  busy.add(id);
  errors.delete(id);
  render();
  try {
    const raw = await fetchTerms(address);
    if (raw?.id !== id) throw new Error("That address belongs to another vendor.");
    fresh.add(id);
    const kept = desk.receive(raw, "read from its website");
    if (!kept.ok) throw new Error(kept.reason);
  } catch (error) {
    errors.set(id, error.message);
  } finally {
    busy.delete(id);
    render();
    setTimeout(() => fresh.delete(id), 900);
  }
}

const addressOf = (vendor) => DIRECTORY.find((entry) => entry.id === vendor.id)?.terms || (vendor.how === "typed in by you" ? "" : vendor.page);

function showVendors() {
  $("#vendor-list").replaceChildren(...desk.vendors.map((vendor) => {
    const address = addressOf(vendor);
    const error = errors.get(vendor.id);
    const status = busy.has(vendor.id) ? "Asking now." : error ? error : vendor.terms ? `Answered at ${vendor.at}, ${vendor.how}.` : "Not asked yet.";
    return h("li", {},
      h("p", {}, h("b", {}, vendor.page ? h("a", { href: vendor.page }, vendor.name) : vendor.name), h("span", {}, vendor.trade), h("span", { class: error ? "bad" : "" }, status)),
      h("div", { class: "acts" },
        address ? h("button", { type: "button", disabled: busy.has(vendor.id), onclick: () => ask(vendor.id, address) }, vendor.terms ? "Ask again" : "Ask") : null,
        h("button", { type: "button", "aria-label": `Remove ${vendor.name}`, onclick: () => { errors.delete(vendor.id); desk.remove(vendor.id); } }, "Remove")));
  }));
}

function render() {
  const report = desk.report();
  showPlan();
  showVerdict(report);
  drawDay($("#day-ruler"), desk, fresh);
  const range = $("#guest-range");
  range.max = String(guestScale(desk));
  if (document.activeElement !== range) range.value = String(desk.plan.guests);
  $("#guest-count").textContent = String(desk.plan.guests);
  $("#guest-note").textContent = drawGuests($("#guest-ruler"), desk);
  $("#power-note").textContent = drawPower($("#power-ruler"), desk);
  showBoard(report);
  showVendors();
}

function planChanged() {
  const { date, start, end, mealStart, mealEnd, guests } = planForm.elements;
  const result = desk.updatePlan({ date: date.value, start: start.value, end: end.value, mealStart: mealStart.value, mealEnd: mealEnd.value, guests: Number(guests.value) });
  planForm.querySelectorAll("[aria-invalid]").forEach((field) => field.removeAttribute("aria-invalid"));
  $("#plan-problem").textContent = result.ok ? "" : result.reason;
  if (!result.ok) planForm.elements[result.field]?.setAttribute("aria-invalid", "true");
}

async function askAll() {
  const all = desk.waiting().length ? desk.waiting() : desk.vendors;
  for (const vendor of [...all]) {
    const address = addressOf(vendor);
    if (address) await ask(vendor.id, address);
  }
}

async function addByAddress(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const note = $("#add-note");
  note.textContent = "Asking now.";
  try {
    const result = desk.receive(await fetchTerms(form.address.value), "read from its website");
    if (!result.ok) throw new Error(result.reason);
    note.textContent = `${result.vendor.name} is on the board.`;
    form.reset();
  } catch (error) {
    note.textContent = error.message;
  }
}

function addByHand(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const value = (name, times = 1) => (form.elements[name].value === "" ? undefined : Math.round(Number(form.elements[name].value) * times * 10) / 10);
  const group = (fields) => Object.fromEntries(Object.entries(fields).filter(([, number]) => number !== undefined));
  const hall = form.trade.value === "hall";
  let number = 1;
  while (desk.vendors.some((vendor) => vendor.id === `own-${number}`)) number += 1;
  const result = desk.receive({
    format: FORMAT, id: `own-${number}`, name: form.elements.vendorName.value, trade: form.trade.value,
    provides: hall ? group({ opensBefore: value("opens", 60), closesAfter: value("closes", 60), seats: value("seats"), powerKw: value("power") }) : {},
    needs: hall ? {} : group({ setup: value("setup", 60), readyBefore: value("ready"), packdown: value("pack", 60), minGuests: value("least"), powerKw: value("power") }),
  }, "typed in by you");
  $("#hand-note").textContent = result.ok ? `${result.vendor.name} is on the board.` : result.reason;
  if (result.ok) { form.reset(); showHandFields(); }
}

function showHandFields() {
  const hall = $("#hand-form").trade.value === "hall";
  document.querySelectorAll("#hand-form [data-for]").forEach((field) => { field.hidden = (field.dataset.for === "hall") !== hall; });
}

desk.listeners.push(render);
planForm.addEventListener("change", planChanged);
planForm.addEventListener("submit", (event) => { event.preventDefault(); planChanged(); });
$("#guest-range").addEventListener("input", (event) => desk.updatePlan({ guests: Math.max(1, Number(event.target.value)) }));
$("#ask-all").addEventListener("click", askAll);
$("#add-form").addEventListener("submit", addByAddress);
$("#hand-form").addEventListener("submit", addByHand);
$("#hand-form").trade.addEventListener("change", showHandFields);
$("#start-empty").addEventListener("click", () => { if (window.confirm("Remove every vendor from the board? Your plan stays.")) for (const vendor of [...desk.vendors]) desk.remove(vendor.id); });
$("#start-again").addEventListener("click", () => { if (window.confirm("Go back to the sample wedding? This removes your plan and your vendors.")) { errors.clear(); desk.reset(); desk.changed(); } });
showHandFields();
render();
new ResizeObserver(() => hangSky($("#day-ruler"))).observe($("#day"));
