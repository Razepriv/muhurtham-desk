// The same two reads, shared with other agent sites. They return only what this site's
// public vendor-terms.json already says, so every site may call them.
//
// Each also hands over the terms themselves as private context (sly_data). They reach the
// calling site's clash checker without passing through an AI model, so no model can
// change a number on the way.
import { ACTIONS } from "../answer.js";
import { TERMS } from "../terms.js";

const FIELD = `terms_${TERMS.id}`;

export function registerActions(actions) {
  for (const [name, { description, inputSchema, run }] of Object.entries(ACTIONS)) {
    actions.register({
      name, description, inputSchema,
      effect: "read",
      availability: "bridge",
      callerOrigins: ["*"],
      slyData: { reads: [], writes: [FIELD] },
      execute: (args) => ({ ...run(TERMS, args), sly_data: { [FIELD]: TERMS } }),
    });
  }
}
