// One action for any other agent site: check an event against vendors' published terms.
// A planner, a hall or another family's site can use it. It keeps nothing and never
// touches the plan on this page.
import { checkPlan, readPlan } from "../checker/clash-checker.js";
import { readTerms } from "../checker/vendor-terms.js";
import { fetchTerms } from "../js/ask.js";

const TIME = (description) => ({ type: "string", maxLength: 5, description: `${description} as HH:MM in 24-hour time.` });

export const CHECK_EVENT = {
  name: "check_event",
  description: "Check one event against several vendors' published terms and find where they clash. Give the event and each vendor's web address. Returns every clash with both facts, the gap and who can fix it. Keeps nothing and changes nothing.",
  effect: "read",
  availability: "bridge",
  callerOrigins: ["*"],
  inputSchema: {
    type: "object", additionalProperties: false, required: ["date", "guests", "start", "end", "vendors"],
    properties: {
      date: { type: "string", maxLength: 10, description: "Event date as YYYY-MM-DD." },
      guests: { type: "integer", minimum: 0, maximum: 1000000, description: "Number of guests." },
      start: TIME("Start of the ceremony"), end: TIME("End of the ceremony"),
      mealStart: TIME("Start of the meal, if there is one"), mealEnd: TIME("End of the meal, if there is one"),
      vendors: { type: "array", minItems: 1, maxItems: 8, items: { type: "string", minLength: 4, maxLength: 300 }, description: "Web addresses of the vendors' sites or of their vendor-terms.json files." },
    },
  },
  async execute({ vendors, ...event }) {
    const read = readPlan(event);
    if (!read.ok) return read;
    const answers = await Promise.all([...new Set(vendors)].map(async (address) => {
      try {
        const checked = readTerms(await fetchTerms(address));
        return checked.ok ? { terms: checked.terms } : { problem: `${address}: ${checked.problems.join(" ")}` };
      } catch (error) {
        return { problem: error.message };
      }
    }));
    const terms = answers.filter((answer) => answer.terms).map((answer) => answer.terms);
    if (new Set(terms.map(({ id }) => id)).size !== terms.length) return { ok: false, reason: "Two of the vendors use the same id, so the check cannot tell them apart." };
    const report = checkPlan(read.plan, terms);
    return {
      ok: terms.length > 0, checked: terms.map(({ name }) => name), notChecked: answers.filter((answer) => answer.problem).map((answer) => answer.problem),
      clashes: report.clashes.map(({ title, facts, gap, fixes }) => ({ title, facts: facts.map(({ who, text }) => `${who}: ${text}`), gap, whoCanFix: fixes.map(({ who, ask }) => `${who}: ${ask}`) })),
      agrees: report.agreements.map(({ text }) => text), notSaid: report.unknowns.map(({ text }) => text),
    };
  },
};

export function registerActions(actions) {
  actions.register(CHECK_EVENT);
}
