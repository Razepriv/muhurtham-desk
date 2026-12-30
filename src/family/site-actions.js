// The actions the page's assistant can use. Each wraps the function the page's own
// buttons use, in js/desk.js. None of them is told a vendor's number by the AI model.
import { readTerms } from "./checker/vendor-terms.js";
import { DIRECTORY } from "./js/directory.js";
import { desk } from "./js/the-desk.js";

const TIME = (description) => ({ type: "string", maxLength: 5, description: `${description} as HH:MM in 24-hour time.` });
const NOTHING = { type: "object", additionalProperties: false, properties: {} };
const termsField = (id) => `terms_${id}`;

export const ACTIONS = [
  {
    name: "get_plan",
    description: "Read the wedding plan on this page, today's date, and each vendor with its id, trade, link and whether it has answered. Call it before you ask any vendor and before you answer about the plan, again in each turn, because the visitor can change the page.",
    effect: "read",
    inputSchema: NOTHING,
    execute: () => {
      const now = new Date().toLocaleDateString("en-CA");
      return {
        today: now, plan: desk.planInWords(),
        vendors: desk.vendors.map(({ id, name, trade, page, terms, how, at }) => ({ vendorId: id, name, trade, page, demo: terms ? terms.demo : DIRECTORY.some((entry) => entry.id === id), answered: Boolean(terms), ...(terms ? { source: how, at } : {}) })),
        cannotDo: "This desk books nothing, sends nothing to vendors and handles no prices or money.",
      };
    },
  },
  {
    name: "update_plan",
    description: "Change the wedding plan on this page, only when the visitor asks. Give only the fields that change. Returns the board, checked again, or ok false with a reason. Vendors that were already asked keep their answers.",
    effect: "write",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        date: { type: "string", maxLength: 10, description: "Wedding date as YYYY-MM-DD." },
        guests: { type: "integer", minimum: 0, maximum: 1000000, description: "Number of guests." },
        start: TIME("Start of the muhurtham"), end: TIME("End of the muhurtham"),
        mealStart: TIME("Start of the meal"), mealEnd: TIME("End of the meal"),
      },
    },
    execute: (args) => desk.updatePlan(args),
  },
  {
    name: "check_clashes",
    description: "Put the vendors' latest answers on the board and check them with this page's own code. Call it once, after the vendors you asked have answered, and whenever the visitor asks what clashes. It receives each vendor's terms privately, so do not pass or repeat numbers to it. Returns every clash with both facts, the gap and who can fix it, what agrees, what nobody has said, and who has not been asked.",
    effect: "write",
    slyData: { reads: DIRECTORY.map(({ id }) => termsField(id)), writes: [] },
    inputSchema: NOTHING,
    execute: (args, { slyData } = {}) => {
      const received = [];
      const problems = [];
      for (const { id, name, page } of DIRECTORY) {
        const raw = slyData?.[termsField(id)];
        if (!raw) continue;
        // A vendor may answer only for itself.
        const read = readTerms(raw);
        if (!read.ok || read.terms.id !== id || new URL(read.terms.page || "about:blank").origin !== new URL(page).origin) {
          problems.push(`${name} sent terms that this page cannot use.`);
          continue;
        }
        desk.receive(raw, "asked by the assistant");
        received.push(name);
      }
      return { ok: true, receivedNow: received, ...(problems.length ? { problems } : {}), ...desk.board() };
    },
  },
  {
    name: "mark_agreed",
    description: "Record that a vendor said yes to the request the board shows for one clash. Call it only when the visitor says that the vendor agreed. Take clashId and vendorId from website_check_clashes in this turn. It contacts nobody. Returns the board, checked again.",
    effect: "write",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["clashId", "vendorId"],
      properties: {
        clashId: { type: "string", minLength: 1, maxLength: 200, description: "The clash, from website_check_clashes." },
        vendorId: { type: "string", minLength: 1, maxLength: 40, description: "The vendor that agreed, from the same clash." },
      },
    },
    execute: ({ clashId, vendorId }) => desk.markAgreed(clashId, vendorId),
  },
];

export function registerActions(actions) {
  for (const action of ACTIONS) actions.register(action);
}
