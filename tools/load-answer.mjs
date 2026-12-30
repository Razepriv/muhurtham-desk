// src/vendor/answer.js is written for a built site, where the checker sits next to it.
// This loads its sayTerms() from the source tree, for the build and the tests.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("./checker/") && context.parentURL?.includes("/src/vendor/")) {
      return next(new URL(`../src/checker/${specifier.slice(10)}`, import.meta.url).href, context);
    }
    return next(specifier, context);
  },
});
export const { ACTIONS, answerDay, sayTerms } = await import("../src/vendor/answer.js");
