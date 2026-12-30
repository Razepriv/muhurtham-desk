// The actions this page's own assistant can use. Both only read.
import { ACTIONS } from "./answer.js";
import { TERMS } from "./terms.js";

export function registerActions(actions) {
  for (const [name, { description, inputSchema, run }] of Object.entries(ACTIONS)) {
    actions.register({ name, description, inputSchema, effect: "read", execute: (args) => run(TERMS, args) });
  }
}
