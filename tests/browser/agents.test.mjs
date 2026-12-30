// Runs the real pages in Chrome, with a script in place of the AI model:
// the family's assistant asks all four vendors' assistants, across five origins, and the
// vendors' terms must reach the family's clash checker unchanged.
// Needs: npm run build, then npm run serve in another terminal.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { openChrome } from "./chrome.mjs";

const origins = JSON.parse(await readFile(new URL("../../origins.local.json", import.meta.url), "utf8"));
const PARTNERS = ["semmaram_hall", "ezhu_ilai_kitchen", "sevvanthi_pandhal", "vidiyal_frames"];
const EXPECTED = ["minimum:caterer+hall", "setup:decorator+hall", "stage:photographer+decorator"];
const REQUEST = "Wedding on 2027-02-14, 340 guests, muhurtham starts 07:30. Are you free, and what do you need?";
let chrome;
before(async () => { chrome = await openChrome(); });
after(() => chrome?.close());

/** Plays every assistant in turn. It keeps what each one was shown. */
function scriptedModel(seen) {
  return ({ messages }) => {
    const system = messages.filter((message) => message.role === "system").map((message) => message.content).join("\n");
    const lastUser = messages.findLastIndex((message) => message.role === "user");
    const results = messages.slice(lastUser + 1).filter((message) => message.role === "tool").map((message) => ({ text: String(message.content) }));
    const family = system.includes("Muhurtham Desk website");
    seen.push({ family, results: results.map((result) => result.text) });
    if (!family) return results.length ? { text: "We are free that day. See our limits." } : { calls: [["website_check_day", { date: "2027-02-14", guests: 340, start: "07:30" }]] };
    if (results.length === 0) return { calls: [["website_get_plan", {}]] };
    if (results.length === 1) return { calls: PARTNERS.map((name) => [name, { request: REQUEST }]) };
    if (results.length === 5) return { calls: [["website_check_clashes", {}]] };
    return { text: "The board shows the clashes." };
  };
}

async function connect(page) {
  await page.until("!!document.querySelector('#ns-input') && !!document.querySelector('#ns-key')", "the assistant");
  await page.run("document.querySelector('details.ns-settings') && (document.querySelector('details.ns-settings').open = true); const key = document.querySelector('#ns-key'); key.value = 'stand-in-for-tests'; key.dispatchEvent(new Event('input', {bubbles: true})); document.querySelector('#ns-apply').click()");
  await page.until("!/API key required/i.test(document.querySelector('#agent-app').innerText)", "the stand-in key");
  await page.until("!!document.querySelector('#ns-input') && !document.querySelector('#ns-input').disabled", "the assistant to start again");
}
const say = (page, text) => page.run(`const box = document.querySelector('#ns-input'); box.value = ${JSON.stringify(text)}; box.dispatchEvent(new Event('input', {bubbles: true})); document.querySelector('#ns-send').click()`);
const DESK = "import('/js/the-desk.js').then(({desk}) => desk)";

test("the assistant asks four vendors and the terms arrive unchanged", { timeout: 60000 }, async () => {
  const seen = [];
  const page = await chrome.page(`${origins.family}/`, { onModel: scriptedModel(seen) });
  await connect(page);
  await say(page, "Ask all four vendors about our wedding and show me the clashes.");
  for (let n = 1; n <= 4; n += 1) {
    const card = await page.until("(() => { const button = document.querySelector('.ns-consent [data-d]:not([data-d=decline])'); if (!button) return ''; const text = button.closest('.ns-consent').innerText; button.click(); return text; })()", `consent card ${n}`);
    assert.match(card, /Wedding on 2027-02-14/, "the card shows what will be sent");
  }
  await page.until("/The board shows the clashes/.test(document.querySelector('#agent-app').innerText)", "the final answer", 25);
  const got = await page.run(`${DESK}.then((desk) => ({ clashes: desk.report().clashes.map(({id}) => id), vendors: desk.vendors.map(({id, how, terms}) => ({id, how, terms})) }))`);
  assert.deepEqual(got.clashes.toSorted(), EXPECTED);
  for (const vendor of got.vendors) {
    assert.equal(vendor.how, "asked by the assistant");
    const published = JSON.parse(await readFile(new URL(`../../sites/${vendor.id}/vendor-terms.json`, import.meta.url), "utf8"));
    assert.deepEqual(vendor.terms.needs, published.needs ?? {});
    assert.deepEqual(vendor.terms.provides, published.provides ?? {});
  }
  // The family's model never sees the raw terms; the check's result is all it reads.
  assert.ok(!seen.some(({ family, results }) => family && results.some((text) => /vendor-terms\/0\.1|"minGuests"/.test(text))), "raw terms reached the family's model");
  assert.equal(await page.run("document.querySelectorAll('#clashes > li').length"), 3);
  assert.deepEqual(page.problems, []);
});

test("a declined vendor is left out and nothing about it is invented", { timeout: 60000 }, async () => {
  const page = await chrome.page(`${origins.family}/`, { onModel: scriptedModel([]) });
  await page.until("!!document.querySelector('#ns-input')", "the assistant");
  await page.run(`${DESK}.then((desk) => { desk.reset(); desk.changed(); })`);
  if (await page.run("/API key required/i.test(document.querySelector('#agent-app').innerText)")) await connect(page);
  await say(page, "Ask all four vendors.");
  for (let n = 1; n <= 4; n += 1) {
    await page.until("(() => { const card = [...document.querySelectorAll('.ns-consent')].find((item) => item.querySelector('[data-d]')); if (!card) return ''; const caterer = /Ezhu Ilai/.test(card.innerText); card.querySelector(caterer ? '[data-d=decline]' : '[data-d]:not([data-d=decline])').click(); return 'yes'; })()", `consent card ${n}`);
  }
  await page.until("/The board shows the clashes/.test(document.querySelector('#agent-app').innerText)", "the final answer", 25);
  const got = await page.run(`${DESK}.then((desk) => ({ clashes: desk.report().clashes.map(({id}) => id), waiting: desk.board().notAskedYet }))`);
  assert.deepEqual(got.waiting, ["Ezhu Ilai Kitchen"]);
  assert.deepEqual(got.clashes.toSorted(), EXPECTED.slice(1));
});

test("the board works without any AI, and agreements close the clashes", { timeout: 30000 }, async () => {
  const page = await chrome.page(`${origins.family}/`);
  await page.until("!!document.querySelector('#weekday').textContent", "the page");
  await page.run(`${DESK}.then((desk) => { desk.reset(); desk.changed(); })`);
  await page.run("document.querySelector('#ask-all').click()");
  await page.until("document.querySelectorAll('#clashes > li').length === 3", "three clashes");
  // The third yes makes the decorator start earlier than the hall agreed to open, so the
  // board must show that new clash. The fourth yes settles it.
  const counts = [];
  for (let yes = 1; yes <= 4; yes += 1) {
    await page.run("[...document.querySelectorAll('#clashes button')].find((button) => button.textContent === 'They said yes').click()");
    counts.push(await page.run("document.querySelectorAll('#clashes > li').length"));
  }
  assert.deepEqual(counts, [2, 1, 1, 0]);
  assert.match(await page.run("document.querySelector('#verdict').textContent"), /Nothing clashes/);
  assert.match(await page.run("document.querySelector('#thread').getAttribute('aria-label')"), /nothing clashes/);
  await page.run("document.querySelector('#agreed button').click()");
  await page.until("document.querySelectorAll('#clashes > li').length >= 1", "the clash to come back after Undo");
  assert.deepEqual(page.problems, []);
});

test("another site can check its own event, and the family's plan stays as it was", { timeout: 30000 }, async () => {
  const page = await chrome.page(`${origins.family}/`);
  await page.until("!!document.querySelector('#weekday').textContent", "the page");
  const vendors = ["hall", "caterer", "decorator", "photographer"].map((id) => `${origins[id]}/`);
  const ask = (event) => page.run(`import("/bridge/bridge-actions.js").then(({CHECK_EVENT}) => CHECK_EVENT.execute(${JSON.stringify(event)}))`);
  const before = await page.run("localStorage.getItem('muhurtham-desk/1')");
  const found = await ask({ date: "2027-02-14", guests: 340, start: "07:30", end: "09:00", vendors });
  assert.equal(found.ok, true);
  assert.equal(found.clashes.length, 3);
  assert.equal(found.checked.length, 4);
  const partly = await ask({ date: "2027-02-14", guests: 340, start: "07:30", end: "09:00", vendors: [vendors[0], "http://localhost:9/"] });
  assert.equal(partly.checked.length, 1);
  assert.equal(partly.notChecked.length, 1);
  assert.equal((await ask({ date: "soon", guests: 340, start: "07:30", end: "09:00", vendors })).ok, false);
  assert.equal(await page.run("localStorage.getItem('muhurtham-desk/1')"), before);
});

test("a family can write in a vendor, and add one by web address", { timeout: 30000 }, async () => {
  const page = await chrome.page(`${origins.family}/`);
  await page.until("!!document.querySelector('#weekday').textContent", "the page");
  await page.run(`${DESK}.then((desk) => { desk.reset(); for (const vendor of [...desk.vendors]) desk.remove(vendor.id); })`);
  await page.run("(() => { const form = document.querySelector('#hand-form'); form.elements.vendorName.value = 'Town hall'; form.elements.opens.value = '6'; form.elements.seats.value = '200'; form.requestSubmit(); })()");
  await page.run(`(() => { const form = document.querySelector('#add-form'); form.elements.address.value = '${origins.decorator}'; form.requestSubmit(); })()`);
  await page.until("/Sevvanthi Pandhal is on the board/.test(document.querySelector('#add-note').textContent)", "the vendor to answer");
  const ids = await page.run(`${DESK}.then((desk) => desk.report().clashes.map(({id}) => id))`);
  assert.ok(ids.some((id) => id.startsWith("setup:decorator")), String(ids));
  assert.ok(ids.some((id) => id.startsWith("seats:")), String(ids));
  await page.run("(() => { const form = document.querySelector('#add-form'); form.elements.address.value = 'http://localhost:9'; form.requestSubmit(); })()");
  await page.until("/did not answer/.test(document.querySelector('#add-note').textContent)", "a plain error");
});

test("each vendor page answers for a day and a slider, at phone width too", { timeout: 40000 }, async () => {
  for (const id of ["hall", "caterer", "decorator", "photographer"]) {
    const page = await chrome.page(`${origins[id]}/`, { width: 375, height: 812 });
    // The slider is in the HTML, so wait until the page's scripts have run too.
    await page.until("document.readyState === 'complete' && !!document.querySelector('input[type=range]')", `${id}'s page`);
    assert.ok(await page.run("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `${id} is wider than the phone`);
    const words = await page.run("document.querySelector('main section').innerText");
    await page.run("(() => { const range = document.querySelector('input[type=range]'); range.value = range.value === range.min ? range.max : range.min; range.dispatchEvent(new Event('input', {bubbles: true})); })()");
    assert.notEqual(await page.run("document.querySelector('main section').innerText"), words, `${id}'s slider changes its words`);
    const before = await page.run("document.querySelector('#day').innerText.length");
    await page.run("document.querySelector('#day form').requestSubmit()");
    await page.until(`document.querySelector('#day').innerText.length > ${before} + 30`, `${id}'s answer for the day`);
    assert.deepEqual(page.problems, []);
  }
});
