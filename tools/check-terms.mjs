// Checks a vendor-terms.json, from a file or a web address, and says what a family will see.
//   npm run check-terms -- https://your-site.example
//   npm run check-terms -- path/to/vendor-terms.json
import { readFile } from "node:fs/promises";
import { FILE_NAME, NEEDS, PROVIDES, readTerms } from "../src/checker/vendor-terms.js";

const target = process.argv[2];
if (!target) {
  console.error("Give a file or a web address, such as https://your-site.example");
  process.exit(2);
}
let raw;
const notes = [];
try {
  if (/^https?:/i.test(target)) {
    const url = new URL(target);
    const address = url.pathname.endsWith(".json") ? url : new URL(FILE_NAME, url.pathname.endsWith("/") ? url : `${url.href}/`);
    const response = await fetch(address, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`${address} answered ${response.status}.`);
    if (response.headers.get("access-control-allow-origin") !== "*") notes.push("Other websites cannot read this file yet. Send the header Access-Control-Allow-Origin: * with it.");
    raw = await response.json();
  } else raw = JSON.parse(await readFile(target, "utf8"));
} catch (error) {
  console.error(`Could not read the terms. ${error.message}`);
  process.exit(1);
}
const read = readTerms(raw);
if (!read.ok) {
  console.error(["These terms cannot be used:", ...read.problems.map((problem) => `- ${problem}`)].join("\n"));
  process.exit(1);
}
const { terms } = read;
console.log(`${terms.name} (${terms.trade}) can be used.`);
for (const [group, fields] of [["provides", PROVIDES], ["needs", NEEDS]]) for (const [key, value] of Object.entries(terms[group])) console.log(`- ${fields[key].label}: ${Array.isArray(value) ? value.join(", ") : value}`);
if (!terms.knowsDates) notes.push('There is no "unavailable" list, so families will be told to ask about the date.');
for (const note of notes) console.log(`Note: ${note}`);
if (notes.length && notes[0].startsWith("Other")) process.exitCode = 1;
