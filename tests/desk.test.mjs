import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { before } from "node:test";

// These tests read the built family site: run "npm run build" first.
const site = new URL("../sites/family/", import.meta.url);
const terms = async (id) => JSON.parse(await readFile(new URL(`../sites/${id}/vendor-terms.json`, import.meta.url), "utf8"));
let Desk;
before(async () => { ({ Desk } = await import(new URL("js/desk.js", site))); });

class Memory {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.get(key) ?? null; }
  setItem(key, value) { this.map.set(key, value); }
}
async function full(storage) {
  const desk = new Desk(storage);
  for (const id of ["hall", "caterer", "decorator", "photographer"]) assert.ok(desk.receive(await terms(id), "test").ok);
  return desk;
}

test("nothing is claimed before a vendor answers", () => {
  const board = new Desk().board();
  assert.equal(board.clashes.length, 0);
  assert.equal(board.agrees.length, 0);
  assert.equal(board.notAskedYet.length, 4);
});

test("the desk survives a reload, with agreements", async () => {
  const memory = new Memory();
  const desk = await full(memory);
  const clash = desk.report().clashes.find((item) => item.id.startsWith("minimum"));
  assert.ok(desk.markAgreed(clash.id, "caterer").ok);
  const again = new Desk(memory);
  assert.equal(again.agreements.length, 1);
  assert.deepEqual(again.report().clashes.map(({ id }) => id), desk.report().clashes.map(({ id }) => id));
});

test("damaged storage cannot break the desk", () => {
  for (const text of ["{", "null", "[]", '{"plan":{"guests":-1},"vendors":[{"id":"hall","terms":{"format":"x"}},null],"agreements":[{"vendor":"hall","field":"__proto__.x","value":1}]}']) {
    const memory = new Memory();
    memory.setItem("muhurtham-desk/1", text);
    const desk = new Desk(memory);
    assert.equal(desk.plan.guests, 340);
    assert.equal(desk.agreements.length, 0);
  }
});

test("a new answer replaces what was agreed on the old one", async () => {
  const desk = await full();
  const clash = desk.report().clashes.find((item) => item.id.startsWith("minimum"));
  desk.markAgreed(clash.id, "caterer");
  desk.receive(await terms("caterer"), "test");
  assert.equal(desk.agreements.length, 0);
  assert.ok(desk.report().clashes.some((item) => item.id.startsWith("minimum")));
});

test("an agreement needs a clash on the board and a vendor who can fix it", async () => {
  const desk = await full();
  assert.equal(desk.markAgreed("no such clash", "hall").ok, false);
  assert.equal(desk.markAgreed(desk.report().clashes[0].id, "nobody").ok, false);
  assert.equal(desk.agreements.length, 0);
});

test("a plan that makes no sense changes nothing", async () => {
  const desk = await full();
  for (const change of [{ guests: 0 }, { date: "2027-02-30" }, { end: "05:00" }]) {
    const result = desk.updatePlan(change);
    assert.equal(result.ok, false);
    assert.ok(result.reason);
  }
  assert.equal(desk.plan.guests, 340);
});

test("one vendor cannot answer for another through the assistant", async () => {
  const { ACTIONS } = await import(new URL("site-actions.js", site));
  const check = ACTIONS.find((action) => action.name === "check_clashes");
  const caterer = await terms("caterer");
  const wrong = check.execute({}, { slyData: { terms_hall: caterer, terms_caterer: { ...caterer, page: "https://other.example/" } } });
  assert.deepEqual(wrong.receivedNow, []);
  assert.equal(wrong.problems.length, 2);
  const right = check.execute({}, { slyData: { terms_caterer: caterer } });
  assert.deepEqual(right.receivedNow, ["Ezhu Ilai Kitchen"]);
});

test("a web address becomes the address of a terms file", async () => {
  const { termsAddress } = await import(new URL("js/ask.js", site));
  assert.equal(termsAddress("vendor.example"), "https://vendor.example/vendor-terms.json");
  assert.equal(termsAddress("https://vendor.example/halls/one"), "https://vendor.example/halls/one/vendor-terms.json");
  assert.equal(termsAddress("https://vendor.example/a/terms.json"), "https://vendor.example/a/terms.json");
  // A public desk must not be used to look at a visitor's own computer.
  for (const bad of ["http://vendor.example", "http://localhost:8091", "javascript:alert(1)", "file:///etc/hosts", "https://a:b@vendor.example", ""]) assert.throws(() => termsAddress(bad), undefined, bad);
});
