// The desk: the family's plan, what each vendor answered, and what vendors agreed to since.
// It knows nothing about the page, so the page, the assistant and the tests share it.
import { checkPlan, readPlan, sayClock, sayDate, clockToMinutes, timesFor } from "../checker/clash-checker.js";
import { applyAgreements, NEEDS, PROVIDES, readTerms } from "../checker/vendor-terms.js";
import { DIRECTORY } from "./directory.js";

export const SAMPLE = { date: "2027-02-14", start: "07:30", end: "09:00", guests: 340, mealStart: "08:30", mealEnd: "10:30" };
const KEY = "muhurtham-desk/1";
const MOST_VENDORS = 12;
const refuse = (reason, field) => ({ ok: false, reason, ...(field ? { field } : {}) });

export class Desk {
  constructor(storage = null) {
    this.storage = storage;
    this.listeners = [];
    this.reset();
    this.restore();
  }

  reset() {
    this.plan = { ...SAMPLE };
    // Each vendor is {id, name, trade, page, terms, how, at}. No terms means not asked yet.
    this.vendors = DIRECTORY.map(({ id, name, trade, page }) => ({ id, name, trade, page, terms: null, how: "", at: "" }));
    this.agreements = [];
  }

  /** Read the saved desk again. Anything that no longer passes the checks is dropped. */
  restore() {
    let saved = null;
    try { saved = JSON.parse(this.storage?.getItem(KEY) || "null"); } catch { saved = null; }
    if (!saved || typeof saved !== "object") return;
    const plan = readPlan(saved.plan);
    if (plan.ok) this.plan = plan.plan;
    if (Array.isArray(saved.vendors)) {
      const vendors = [];
      for (const vendor of saved.vendors.slice(0, MOST_VENDORS)) {
        const known = DIRECTORY.find((entry) => entry.id === vendor?.id);
        const read = vendor?.terms ? readTerms(vendor.terms) : null;
        if (read?.ok && read.terms.id === vendor.id) vendors.push({ id: vendor.id, name: read.terms.name, trade: read.terms.trade, page: read.terms.page, terms: read.terms, how: String(vendor.how || ""), at: String(vendor.at || "") });
        else if (known) vendors.push({ id: known.id, name: known.name, trade: known.trade, page: known.page, terms: null, how: "", at: "" });
      }
      this.vendors = vendors;
    }
    for (const item of Array.isArray(saved.agreements) ? saved.agreements : []) this.agree(item.vendor, item.field, item.value);
  }

  changed() {
    try { this.storage?.setItem(KEY, JSON.stringify({ plan: this.plan, vendors: this.vendors, agreements: this.agreements })); } catch { /* The desk still works without storage. */ }
    for (const listener of this.listeners) listener();
  }

  /** Change some fields of the plan. Refuses a plan that makes no sense, and then changes nothing. */
  updatePlan(changes) {
    const read = readPlan({ ...this.plan, ...changes });
    if (!read.ok) return read;
    this.plan = read.plan;
    this.changed();
    return { ok: true, ...this.board() };
  }

  /** Keep one vendor's answer. "how" says where it came from, for the board. */
  receive(raw, how) {
    const read = readTerms(raw);
    if (!read.ok) return refuse(`These vendor terms cannot be used. ${read.problems.join(" ")}`);
    const { terms } = read;
    const at = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const entry = { id: terms.id, name: terms.name, trade: terms.trade, page: terms.page, terms, how, at };
    const index = this.vendors.findIndex((vendor) => vendor.id === terms.id);
    if (index >= 0) {
      this.vendors[index] = entry;
      // A fresh answer replaces what was agreed on the old one.
      this.agreements = this.agreements.filter((item) => item.vendor !== terms.id);
    } else if (this.vendors.length >= MOST_VENDORS) {
      return refuse(`The board holds ${MOST_VENDORS} vendors. Remove one first.`);
    } else {
      this.vendors.push(entry);
    }
    this.changed();
    return { ok: true, vendor: entry };
  }

  remove(id) {
    this.vendors = this.vendors.filter((vendor) => vendor.id !== id);
    this.agreements = this.agreements.filter((item) => item.vendor !== id);
    this.changed();
  }

  agree(vendorId, field, value) {
    const vendor = this.vendors.find((item) => item.id === vendorId);
    if (!vendor?.terms) return refuse("That vendor has not answered yet.");
    const [group, key] = String(field).split(".");
    const fields = { provides: PROVIDES, needs: NEEDS }[group];
    if (!fields || !Object.hasOwn(fields, key)) return refuse("The board cannot record that change.");
    const test = readTerms({ ...vendor.terms, [group]: { ...vendor.terms[group], [key]: value } });
    if (!test.ok) return refuse(test.problems.join(" "));
    this.agreements = this.agreements.filter((item) => !(item.vendor === vendorId && item.field === field));
    this.agreements.push({ vendor: vendorId, field, value: test.terms[group][key] });
    return { ok: true };
  }

  /** Record that a vendor said yes to the request the board shows for one clash. */
  markAgreed(clashId, vendorId) {
    const clash = this.report().clashes.find((item) => item.id === clashId);
    if (!clash) return refuse("That clash is not on the board now.");
    const fix = clash.fixes.find((item) => item.vendor === vendorId && item.field);
    if (!fix) return refuse("The board has no request to that vendor for this clash.");
    const done = this.agree(fix.vendor, fix.field, fix.value);
    if (!done.ok) return done;
    this.changed();
    return { ok: true, recorded: `${fix.who} agreed: ${fix.ask}`, ...this.board() };
  }

  undoAgreement(vendorId, field) {
    this.agreements = this.agreements.filter((item) => !(item.vendor === vendorId && item.field === field));
    this.changed();
  }

  /** The vendors that answered, with later agreements applied. */
  answered() {
    return this.vendors.filter((vendor) => vendor.terms).map((vendor) => applyAgreements(vendor.terms, this.agreements));
  }

  waiting() {
    return this.vendors.filter((vendor) => !vendor.terms);
  }

  report() {
    return checkPlan(this.plan, this.answered());
  }

  /** The board in plain words, for the assistant. */
  board() {
    const report = this.report();
    return {
      plan: this.planInWords(),
      clashes: report.clashes.map(({ id, title, facts, gap, fixes }) => ({
        clashId: id, title, facts: facts.map((fact) => `${fact.who}: ${fact.text}`), gap,
        whoCanFix: fixes.map((fix) => ({ who: fix.who, ...(fix.vendor ? { vendorId: fix.vendor } : {}), ask: fix.ask })),
      })),
      agrees: report.agreements.map((item) => item.text),
      notSaid: report.unknowns.map((item) => ({ missing: item.text, ask: item.ask })),
      notAskedYet: this.waiting().map((vendor) => vendor.name),
      agreedSince: this.agreements.map((item) => this.sayAgreement(item)),
    };
  }

  sayAgreement({ vendor, field }) {
    const [group, key] = field.split(".");
    const name = this.vendors.find((item) => item.id === vendor)?.name || vendor;
    return `${name}: ${{ provides: PROVIDES, needs: NEEDS }[group][key].label.toLowerCase()}`;
  }

  planInWords() {
    const { date, start, end, guests, mealStart, mealEnd } = this.plan;
    const clock = (text) => sayClock(clockToMinutes(text));
    return {
      date, dateInWords: sayDate(date), guests, start, end, mealStart, mealEnd,
      inWords: `${guests} guests on ${sayDate(date)}. The muhurtham is from ${clock(start)} to ${clock(end)}.${mealStart ? ` The meal is from ${clock(mealStart)} to ${clock(mealEnd)}.` : ""}`,
    };
  }

  times(vendor) {
    return timesFor(this.plan, vendor);
  }
}
