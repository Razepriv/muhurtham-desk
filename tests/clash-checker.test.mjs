import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { checkPlan, readPlan, sayClock, sayLength } from "../src/checker/clash-checker.js";
import { applyAgreements, readTerms } from "../src/checker/vendor-terms.js";

const load = async (id) => {
  const read = readTerms(JSON.parse(await readFile(new URL(`../src/vendors/${id}/vendor-terms.json`, import.meta.url), "utf8")));
  assert.equal(read.ok, true, JSON.stringify(read.problems));
  return read.terms;
};
const ALL = await Promise.all(["hall", "caterer", "decorator", "photographer"].map(load));
const SAMPLE = { date: "2027-02-14", start: "07:30", end: "09:00", guests: 340, mealStart: "08:30", mealEnd: "10:30" };
const plan = (changes = {}) => {
  const read = readPlan({ ...SAMPLE, ...changes });
  assert.equal(read.ok, true, read.reason);
  return read.plan;
};
const kinds = (report) => report.clashes.map((clash) => clash.id);
const vendor = (id, provides = {}, needs = {}, more = {}) => {
  const read = readTerms({ format: "vendor-terms/0.1", id, name: id, trade: more.trade || id, unavailable: [], provides, needs });
  assert.equal(read.ok, true, JSON.stringify(read.problems));
  return read.terms;
};

test("the sample wedding has exactly the clashes the vendors' facts give", () => {
  assert.deepEqual(kinds(checkPlan(plan(), ALL)), ["minimum:caterer+hall", "setup:decorator+hall", "stage:photographer+decorator"]);
});

test("the set-up clash shows both facts and the right gap", () => {
  const clash = checkPlan(plan(), ALL).clashes.find((item) => item.kind === "setup");
  // 07:30 less 30 minutes less 8 hours is 23:00 the day before. The hall opens at 01:30.
  assert.match(clash.facts[0].text, /11 pm the day before/);
  assert.match(clash.facts[1].text, /1:30 am/);
  assert.equal(clash.gap, "2 hours 30 minutes");
});

test("each suggested fix that has a value removes its own clash", () => {
  for (const guests of [340, 360]) {
    for (const mealEnd of ["10:30", "09:30"]) {
      const event = plan({ guests, mealEnd });
      for (const clash of checkPlan(event, ALL).clashes) {
        for (const fix of clash.fixes.filter((item) => item.field)) {
          const after = checkPlan(event, ALL.map((item) => applyAgreements(item, [fix])));
          assert.ok(!kinds(after).includes(clash.id), `${clash.id} stays after ${fix.vendor} ${fix.field}=${fix.value}`);
        }
      }
    }
  }
});

test("times: a set-up that fits exactly is not a clash, one minute less is", () => {
  const crew = vendor("decorator", {}, { setup: 120, readyBefore: 0 });
  assert.deepEqual(kinds(checkPlan(plan(), [vendor("hall", { opensBefore: 120, seats: 500, powerKw: 1 }), crew])), []);
  assert.deepEqual(kinds(checkPlan(plan(), [vendor("hall", { opensBefore: 119, seats: 500, powerKw: 1 }), crew])), ["setup:decorator+hall"]);
});

test("people: the limits themselves are allowed", () => {
  const hall = vendor("hall", { seats: 340 });
  const cook = vendor("caterer", {}, { minGuests: 340, maxGuests: 340 });
  assert.deepEqual(kinds(checkPlan(plan(), [hall, cook])), []);
  assert.deepEqual(kinds(checkPlan(plan({ guests: 341 }), [hall, cook])), ["seats:hall", "maximum:caterer"]);
  assert.deepEqual(kinds(checkPlan(plan({ guests: 339 }), [hall, cook])), ["minimum:caterer"]);
});

test("packing up counts from the end of the meal, not only the ceremony", () => {
  const hall = vendor("hall", { closesAfter: 60 });
  const crew = vendor("caterer", {}, { packdown: 90 });
  const clash = checkPlan(plan(), [hall, crew]).clashes[0];
  assert.equal(clash.kind, "packdown");
  assert.match(clash.facts[0].text, /12 pm/);
  assert.match(clash.facts[1].text, /11:30 am/);
});

test("meal sittings round up, at both sides of the boundary", () => {
  const hall = vendor("hall", { diningSeats: 100 });
  const cook = vendor("caterer", {}, { sitting: 40 });
  assert.ok(!kinds(checkPlan(plan({ guests: 300 }), [hall, cook])).some((id) => id.startsWith("meal")));
  assert.ok(kinds(checkPlan(plan({ guests: 301 }), [hall, cook])).some((id) => id.startsWith("meal")));
});

test("power is added across vendors without rounding noise", () => {
  const users = [vendor("caterer", {}, { powerKw: 0.1 }), vendor("decorator", {}, { powerKw: 0.2 })];
  assert.ok(!kinds(checkPlan(plan(), [vendor("hall", { powerKw: 0.3 }), ...users])).length);
  assert.equal(checkPlan(plan(), [vendor("hall", { powerKw: 0.2 }), ...users]).clashes[0].gap, "0.1 kW");
});

test("house rules and taken dates clash", () => {
  const hall = vendor("hall", { forbids: ["open-flame"] });
  const cook = vendor("caterer", {}, { brings: ["open-flame", "steam-cooker"] });
  assert.equal(checkPlan(plan(), [hall, cook]).clashes[0].gap, "open flame");
  const taken = kinds(checkPlan(plan({ date: "2027-02-21" }), ALL));
  assert.ok(taken.includes("date:decorator") && taken.includes("date:photographer") && !taken.includes("date:hall"));
});

test("silence is reported as a question, never as a pass", () => {
  const report = checkPlan(plan(), [vendor("hall"), vendor("caterer")]);
  assert.equal(report.clashes.length, 0);
  assert.equal(report.agreements.filter((item) => item.kind !== "date").length, 0);
  assert.equal(report.unknowns.length, 5);
  const read = readTerms({ format: "vendor-terms/0.1", id: "x", name: "X", trade: "florist" });
  assert.match(checkPlan(plan(), [read.terms]).unknowns[0].text, /has not said whether it is free/);
});

test("an agreement changes the check and leaves the vendor's own terms alone", () => {
  const before = structuredClone(ALL[0]);
  const after = applyAgreements(ALL[0], [{ vendor: "hall", field: "provides.opensBefore", value: 510 }, { vendor: "caterer", field: "needs.setup", value: 1 }, { vendor: "hall", field: "provides.__proto__", value: 1 }]);
  assert.deepEqual(ALL[0], before);
  assert.equal(after.provides.opensBefore, 510);
  assert.deepEqual(after.agreed, { "provides.opensBefore": { before: 360 } });
});

test("bad terms are refused with a reason, and unknown fields are dropped", () => {
  const good = { format: "vendor-terms/0.1", id: "a", name: "A", trade: "hall" };
  for (const bad of [null, [], {}, { ...good, format: "x" }, { ...good, id: "A B" }, { ...good, page: "javascript:alert(1)" }, { ...good, unavailable: ["2027-02-30"] },
    { ...good, provides: { seats: "350" } }, { ...good, provides: { seats: -1 } }, { ...good, needs: { setup: 1.5 } }, { ...good, needs: { brings: ["<b>"] } }, { ...good, needs: { minGuests: 5, maxGuests: 4 } }]) {
    const read = readTerms(bad);
    assert.equal(read.ok, false, JSON.stringify(bad));
    assert.ok(read.problems.length);
  }
  const read = readTerms({ ...good, name: "A\u202e\nB", provides: { future: 1, seats: 10 }, price: 5 });
  assert.equal(read.terms.name, "A B");
  assert.deepEqual(read.terms.provides, { seats: 10 });
  assert.ok(!("price" in read.terms));
});

test("bad plans are refused with the field to fix", () => {
  for (const [changes, field] of [[{ date: "2027-02-30" }, "date"], [{ date: "" }, "date"], [{ guests: 0 }, "guests"], [{ guests: 1.5 }, "guests"], [{ start: "7:30" }, "start"], [{ start: "24:00" }, "start"], [{ end: "07:30" }, "end"], [{ mealStart: "" }, "mealStart"], [{ mealEnd: "08:30" }, "mealEnd"]]) {
    const read = readPlan({ ...SAMPLE, ...changes });
    assert.equal(read.ok, false, JSON.stringify(changes));
    assert.equal(read.field, field);
  }
  assert.equal(readPlan({ ...SAMPLE, mealStart: "", mealEnd: "" }).ok, true);
});

test("clock and length words", () => {
  assert.equal(sayClock(0), "12 am");
  assert.equal(sayClock(720), "12 pm");
  assert.equal(sayClock(-60), "11 pm the day before");
  assert.equal(sayClock(1500), "1 am the next day");
  assert.equal(sayClock(-1441), "11:59 pm, 2 days before");
  assert.equal(sayLength(0), "0 minutes");
  assert.equal(sayLength(61), "1 hour 1 minute");
});

test("impossible fixes are left out, and every clash still has one", () => {
  const event = plan({ mealEnd: "08:45" });
  const hall = vendor("hall", { opensBefore: 10, closesAfter: 0, diningSeats: 10, powerKw: 1 });
  const crew = vendor("decorator", {}, { setup: 60, readyBefore: 60, packdown: 30, powerKw: 5, sitting: 40 });
  const report = checkPlan(event, [hall, crew]);
  assert.deepEqual(report.clashes.map((clash) => clash.kind), ["setup", "packdown", "meal", "power"]);
  for (const clash of report.clashes) {
    assert.ok(clash.fixes.length, clash.id);
    assert.ok(clash.fixes.every((fix) => fix.who && fix.ask && !/\b0 (minutes|kW)|Infinity|NaN|undefined/.test(fix.ask)), JSON.stringify(clash.fixes));
  }
  assert.equal(report.clashes[0].fixes.length, 1);
});
