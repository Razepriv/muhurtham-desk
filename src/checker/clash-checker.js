// The clash checker. Plain code, no AI, no network and no page: it takes a plan and a list
// of vendor terms, and returns every clash with the two facts behind it, the size of the
// gap, who can fix it and what to ask them. It also lists what agrees and what nobody has
// said yet, so silence never looks like a pass.
//
//   import { checkPlan } from "./clash-checker.js";
//   const { clashes, agreements, unknowns } = checkPlan(plan, vendorTerms);

const DAY = 24 * 60;

/** Turn "07:30" into minutes after midnight, or null. */
export function clockToMinutes(text) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(text ?? ""));
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Say a clock time in words, such as "11 pm the day before". Minutes count from midnight of the wedding day. */
export function sayClock(minutes) {
  const day = Math.floor(minutes / DAY);
  const within = ((minutes % DAY) + DAY) % DAY;
  const hour = Math.floor(within / 60);
  const minute = within % 60;
  const clock = `${hour % 12 === 0 ? 12 : hour % 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "am" : "pm"}`;
  if (day === 0) return clock;
  if (day === -1) return `${clock} the day before`;
  if (day < -1) return `${clock}, ${-day} days before`;
  if (day === 1) return `${clock} the next day`;
  return `${clock}, ${day} days after`;
}

/** Say a length of time, such as "2 hours 30 minutes". */
export function sayLength(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [];
  if (hours) parts.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  if (rest || !hours) parts.push(`${rest} minute${rest === 1 ? "" : "s"}`);
  return parts.join(" ");
}

export function sayDate(date) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

const sayThing = (word) => word.replaceAll("-", " ");
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const round = (number) => Math.round(number * 10) / 10;

/**
 * Check a plan before it is used. Returns {ok: true, plan} or {ok: false, reason, field}.
 * A plan is {date, start, end, guests, mealStart?, mealEnd?}, with clock times as "HH:MM".
 */
export function readPlan(raw) {
  const refuse = (field, reason) => ({ ok: false, field, reason });
  const plan = raw && typeof raw === "object" ? raw : {};
  const date = String(plan.date ?? "");
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : new Date(NaN);
  if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(date)) return refuse("date", "Give the wedding date as a real date, such as 2027-02-14.");
  if (!Number.isInteger(plan.guests) || plan.guests < 1 || plan.guests > 100000) return refuse("guests", "Give the number of guests as a whole number from 1 to 100,000.");
  const start = clockToMinutes(plan.start);
  if (start === null) return refuse("start", "Give the start of the muhurtham as a time, such as 07:30.");
  const end = clockToMinutes(plan.end);
  if (end === null || end <= start) return refuse("end", "The muhurtham must end after it starts, on the same day.");
  const hasMeal = Boolean(plan.mealStart || plan.mealEnd);
  const mealStart = clockToMinutes(plan.mealStart);
  const mealEnd = clockToMinutes(plan.mealEnd);
  if (hasMeal && mealStart === null) return refuse("mealStart", "Give the time the meal starts, such as 08:30.");
  if (hasMeal && (mealEnd === null || mealEnd <= mealStart)) return refuse("mealEnd", "The meal must end after it starts, on the same day.");
  return {
    ok: true,
    plan: {
      date, guests: plan.guests, start: plan.start, end: plan.end,
      mealStart: hasMeal ? plan.mealStart : "", mealEnd: hasMeal ? plan.mealEnd : "",
    },
  };
}

/** Work out every clock time the board draws. Minutes count from midnight of the wedding day. */
export function timesFor(plan, vendor) {
  const start = clockToMinutes(plan.start);
  const end = clockToMinutes(plan.end);
  const mealEnd = plan.mealEnd ? clockToMinutes(plan.mealEnd) : end;
  // The event is over when the ceremony and the meal are both over.
  const over = Math.max(end, mealEnd);
  const { provides, needs } = vendor;
  const times = { start, end, over };
  if (provides.opensBefore !== undefined) times.opens = start - provides.opensBefore;
  if (provides.closesAfter !== undefined) times.closes = over + provides.closesAfter;
  if (needs.setup !== undefined) {
    times.setupEnd = start - (needs.readyBefore ?? 0);
    times.setupStart = times.setupEnd - needs.setup;
  }
  if (needs.packdown !== undefined) times.packed = over + needs.packdown;
  if (needs.stageBefore !== undefined) times.wantsStage = start - needs.stageBefore;
  return times;
}

class Report {
  constructor() {
    this.clashes = [];
    this.agreements = [];
    this.unknowns = [];
  }

  // A fact is what one vendor, or the plan, says: {who, text}.
  // A fix is {who, ask}, and for a vendor also {vendor, field, value}: the term that would
  // have to change, and to what. Impossible fixes, such as a set-up of 0 minutes, are null.
  clash(kind, title, facts, gap, allFixes, vendors) {
    const fixes = allFixes.filter(Boolean);
    this.clashes.push({ id: `${kind}:${vendors.join("+")}`, kind, title, facts, gap, fixes, vendors });
  }

  agree(kind, text, vendors) {
    this.agreements.push({ id: `${kind}:${vendors.join("+")}`, kind, text, vendors });
  }

  unknown(kind, text, ask, vendors) {
    this.unknowns.push({ id: `${kind}:${vendors.join("+")}`, kind, text, ask, vendors });
  }
}

const PLAN = "Your plan";

function checkDates(plan, vendors, report) {
  for (const vendor of vendors) {
    if (!vendor.knowsDates) {
      report.unknown("date", `${vendor.name} has not said whether it is free on ${sayDate(plan.date)}.`, `Are you free on ${sayDate(plan.date)}?`, [vendor.id]);
    } else if (vendor.unavailable.includes(plan.date)) {
      report.clash("date", `${vendor.name} is not free on your date`, [
        { who: PLAN, text: `The wedding is on ${sayDate(plan.date)}.` },
        { who: vendor.name, text: "We are already booked on that date." },
      ], "", [
        { who: vendor.name, vendor: vendor.id, ask: `We are planning a wedding on ${sayDate(plan.date)}. Your calendar shows you are booked. Do you have a second team, or a nearby date?` },
        { who: "You", ask: "Move the wedding to a date when every vendor is free, or choose another vendor." },
      ], [vendor.id]);
    } else {
      report.agree("date", `${vendor.name} is free on ${sayDate(plan.date)}.`, [vendor.id]);
    }
  }
}

function checkAccess(plan, vendors, report) {
  const halls = vendors.filter((vendor) => vendor.provides.opensBefore !== undefined || vendor.provides.closesAfter !== undefined);
  for (const vendor of vendors) {
    const own = timesFor(plan, vendor);
    for (const hall of halls) {
      if (hall.id === vendor.id) continue;
      const doors = timesFor(plan, hall);
      if (own.setupStart !== undefined && doors.opens !== undefined) {
        const gap = doors.opens - own.setupStart;
        if (gap > 0) {
          report.clash("setup", `${vendor.name} has to start before ${hall.name} opens`, [
            { who: vendor.name, text: `Set-up takes ${sayLength(vendor.needs.setup)}${vendor.needs.readyBefore ? ` and ends ${sayLength(vendor.needs.readyBefore)} before the muhurtham` : ""}, so we start at ${sayClock(own.setupStart)}.` },
            { who: hall.name, text: `We open ${sayLength(hall.provides.opensBefore)} before the muhurtham, at ${sayClock(doors.opens)}.` },
          ], sayLength(gap), [
            { who: hall.name, vendor: hall.id, ask: `Can you open at ${sayClock(own.setupStart)} for our wedding on ${sayDate(plan.date)}? Our ${vendor.trade} needs ${sayLength(vendor.needs.setup)} to set up.`, field: "provides.opensBefore", value: hall.provides.opensBefore + gap },
            vendor.needs.setup > gap && { who: vendor.name, vendor: vendor.id, ask: `The hall opens at ${sayClock(doors.opens)}. Can you finish the set-up in ${sayLength(vendor.needs.setup - gap)}, with more people or a simpler design?`, field: "needs.setup", value: vendor.needs.setup - gap },
          ], [vendor.id, hall.id]);
        } else {
          report.agree("setup", `${vendor.name} starts at ${sayClock(own.setupStart)}. ${hall.name} opens at ${sayClock(doors.opens)}.`, [vendor.id, hall.id]);
        }
      }
      if (own.packed !== undefined && doors.closes !== undefined) {
        const gap = own.packed - doors.closes;
        if (gap > 0) {
          report.clash("packdown", `${vendor.name} is still packing up when ${hall.name} closes`, [
            { who: vendor.name, text: `Packing up takes ${sayLength(vendor.needs.packdown)}, until ${sayClock(own.packed)}.` },
            { who: hall.name, text: `We close ${sayLength(hall.provides.closesAfter)} after the event, at ${sayClock(doors.closes)}.` },
          ], sayLength(gap), [
            { who: hall.name, vendor: hall.id, ask: `Can you stay open until ${sayClock(own.packed)} on ${sayDate(plan.date)}, so that our ${vendor.trade} can pack up?`, field: "provides.closesAfter", value: hall.provides.closesAfter + gap },
            vendor.needs.packdown > gap && { who: vendor.name, vendor: vendor.id, ask: `The hall closes at ${sayClock(doors.closes)}. Can you pack up in ${sayLength(vendor.needs.packdown - gap)}?`, field: "needs.packdown", value: vendor.needs.packdown - gap },
          ], [vendor.id, hall.id]);
        } else {
          report.agree("packdown", `${vendor.name} is packed up by ${sayClock(own.packed)}. ${hall.name} closes at ${sayClock(doors.closes)}.`, [vendor.id, hall.id]);
        }
      }
    }
  }
}

function checkGuests(plan, vendors, report) {
  for (const vendor of vendors) {
    const { seats } = vendor.provides;
    if (seats !== undefined) {
      if (plan.guests > seats) {
        report.clash("seats", `More guests than ${vendor.name} can seat`, [
          { who: PLAN, text: `${plan.guests} guests.` },
          { who: vendor.name, text: `We seat ${seats}.` },
        ], `${plan.guests - seats} guests`, [
          { who: "You", ask: `Invite ${seats} guests or fewer, or choose a larger hall.` },
          { who: vendor.name, vendor: vendor.id, ask: `We expect ${plan.guests} guests and you seat ${seats}. Can you safely seat ${plan.guests - seats} more?`, field: "provides.seats", value: plan.guests },
        ], [vendor.id]);
      } else {
        report.agree("seats", `${vendor.name} seats ${seats}. You expect ${plan.guests}.`, [vendor.id]);
      }
    }
    const { minGuests, maxGuests } = vendor.needs;
    if (minGuests !== undefined) {
      const small = vendors.filter((hall) => hall.id !== vendor.id && hall.provides.seats !== undefined && hall.provides.seats < minGuests);
      if (small.length) {
        const hall = small.reduce((least, next) => (next.provides.seats < least.provides.seats ? next : least));
        const plates = Math.min(plan.guests, hall.provides.seats);
        report.clash("minimum", `${vendor.name} needs more guests than ${hall.name} can seat`, [
          { who: vendor.name, text: `Our minimum order is ${minGuests} plates.` },
          { who: hall.name, text: `We seat ${hall.provides.seats}.` },
        ], `${minGuests - hall.provides.seats} plates`, [
          { who: vendor.name, vendor: vendor.id, ask: `Our hall seats ${hall.provides.seats} and we expect ${plan.guests} guests. Can you accept an order of ${plates} plates?`, field: "needs.minGuests", value: plates },
          { who: "You", ask: "No guest count suits both. Choose a larger hall or a caterer with a smaller minimum, or accept that some plates go unused." },
        ], [vendor.id, hall.id]);
      } else if (plan.guests < minGuests) {
        report.clash("minimum", `Fewer guests than ${vendor.name} accepts`, [
          { who: vendor.name, text: `Our minimum order is ${minGuests} plates.` },
          { who: PLAN, text: `${plan.guests} guests.` },
        ], `${minGuests - plan.guests} plates`, [
          { who: vendor.name, vendor: vendor.id, ask: `We expect ${plan.guests} guests and your minimum is ${minGuests}. Can you accept a smaller order?`, field: "needs.minGuests", value: plan.guests },
          { who: "You", ask: `Plan for ${minGuests} guests or more, or choose another ${vendor.trade}.` },
        ], [vendor.id]);
      } else {
        report.agree("minimum", `${vendor.name} needs at least ${minGuests} guests. You expect ${plan.guests}.`, [vendor.id]);
      }
    }
    if (maxGuests !== undefined) {
      if (plan.guests > maxGuests) {
        report.clash("maximum", `More guests than ${vendor.name} can serve`, [
          { who: PLAN, text: `${plan.guests} guests.` },
          { who: vendor.name, text: `We serve ${maxGuests} at most.` },
        ], `${plan.guests - maxGuests} guests`, [
          { who: vendor.name, vendor: vendor.id, ask: `We expect ${plan.guests} guests. Can you bring a second team?`, field: "needs.maxGuests", value: plan.guests },
          { who: "You", ask: `Invite ${maxGuests} guests or fewer, or choose another ${vendor.trade}.` },
        ], [vendor.id]);
      } else {
        report.agree("maximum", `${vendor.name} serves up to ${maxGuests} guests. You expect ${plan.guests}.`, [vendor.id]);
      }
    }
  }
}

function checkStage(plan, vendors, report) {
  // Whoever decorates finishes the stage. Others may need it finished earlier.
  const builders = vendors.filter((vendor) => vendor.trade === "decorator" && vendor.needs.setup !== undefined);
  for (const vendor of vendors) {
    if (vendor.needs.stageBefore === undefined) continue;
    const wants = timesFor(plan, vendor).wantsStage;
    for (const builder of builders) {
      if (builder.id === vendor.id) continue;
      const ready = timesFor(plan, builder).setupEnd;
      const gap = ready - wants;
      if (gap > 0) {
        report.clash("stage", `${vendor.name} needs the stage before ${builder.name} finishes it`, [
          { who: vendor.name, text: `We photograph the empty stage ${sayLength(vendor.needs.stageBefore)} before the muhurtham, from ${sayClock(wants)}.` },
          { who: builder.name, text: `We finish ${sayLength(builder.needs.readyBefore ?? 0)} before the muhurtham, at ${sayClock(ready)}.` },
        ], sayLength(gap), [
          { who: builder.name, vendor: builder.id, ask: `Can you finish the stage by ${sayClock(wants)} on ${sayDate(plan.date)}? Our ${vendor.trade} needs it then.`, field: "needs.readyBefore", value: vendor.needs.stageBefore },
          Boolean(builder.needs.readyBefore) && { who: vendor.name, vendor: vendor.id, ask: `The stage is finished at ${sayClock(ready)}. Can you photograph it in ${sayLength(builder.needs.readyBefore ?? 0)}?`, field: "needs.stageBefore", value: builder.needs.readyBefore ?? 0 },
        ], [vendor.id, builder.id]);
      } else {
        report.agree("stage", `${builder.name} finishes the stage at ${sayClock(ready)}. ${vendor.name} needs it at ${sayClock(wants)}.`, [vendor.id, builder.id]);
      }
    }
  }
}

function checkPower(vendors, report) {
  const users = vendors.filter((vendor) => vendor.needs.powerKw);
  if (!users.length) return;
  for (const hall of vendors.filter((vendor) => vendor.provides.powerKw !== undefined)) {
    const total = round(users.reduce((sum, vendor) => sum + vendor.needs.powerKw, 0));
    const ids = [...users.map((vendor) => vendor.id), hall.id];
    const has = hall.provides.powerKw;
    if (total > has) {
      const biggest = users.reduce((most, next) => (next.needs.powerKw > most.needs.powerKw ? next : most));
      report.clash("power", `Your vendors together need more power than ${hall.name} has`, [
        { who: list(users.map((vendor) => vendor.name)), text: `${users.map((vendor) => vendor.needs.powerKw).join(" + ")} = ${total} kW.` },
        { who: hall.name, text: `We have ${has} kW.` },
      ], `${round(total - has)} kW`, [
        { who: hall.name, vendor: hall.id, ask: `Our vendors need ${total} kW together. Do you have a generator for the extra ${round(total - has)} kW?`, field: "provides.powerKw", value: total },
        biggest.needs.powerKw > total - has && { who: biggest.name, vendor: biggest.id, ask: `The hall has ${has} kW and all our vendors need ${total} kW. Can you use ${round(total - has)} kW less?`, field: "needs.powerKw", value: round(biggest.needs.powerKw - (total - has)) },
      ], ids);
    } else {
      report.agree("power", `Your vendors need ${total} kW together. ${hall.name} has ${has} kW.`, ids);
    }
  }
}

function checkMeal(plan, vendors, report) {
  if (!plan.mealStart) return;
  const servers = vendors.filter((vendor) => vendor.needs.sitting);
  const halls = vendors.filter((vendor) => vendor.provides.diningSeats);
  const window = clockToMinutes(plan.mealEnd) - clockToMinutes(plan.mealStart);
  for (const server of servers) {
    for (const hall of halls) {
      const rounds = Math.ceil(plan.guests / hall.provides.diningSeats);
      const total = rounds * server.needs.sitting;
      if (total > window) {
        // How many sittings the meal has time for. With none, more seats cannot help.
        const possible = Math.floor(window / server.needs.sitting);
        const wanted = possible ? Math.ceil(plan.guests / possible) : 0;
        report.clash("meal", "The meal is too short for everyone to eat", [
          { who: `${hall.name} and ${server.name}`, text: `${plan.guests} guests at ${hall.provides.diningSeats} seats is ${rounds} sittings of ${sayLength(server.needs.sitting)}: ${sayLength(total)}.` },
          { who: PLAN, text: `The meal lasts ${sayLength(window)}, from ${sayClock(clockToMinutes(plan.mealStart))} to ${sayClock(clockToMinutes(plan.mealEnd))}.` },
        ], sayLength(total - window), [
          { who: "You", ask: `Serve the meal for ${sayLength(total)}.` },
          possible > 0 && { who: hall.name, vendor: hall.id, ask: `Can you add dining seats? We need ${wanted} in one sitting.`, field: "provides.diningSeats", value: wanted },
        ], [server.id, hall.id]);
      } else {
        report.agree("meal", `${rounds} sitting${rounds === 1 ? "" : "s"} of ${sayLength(server.needs.sitting)} fit in your ${sayLength(window)} meal.`, [server.id, hall.id]);
      }
    }
  }
}

function checkRules(vendors, report) {
  for (const hall of vendors.filter((vendor) => vendor.provides.forbids !== undefined)) {
    for (const vendor of vendors) {
      if (vendor.id === hall.id || !vendor.needs.brings) continue;
      const banned = vendor.needs.brings.filter((thing) => hall.provides.forbids.includes(thing));
      if (banned.length) {
        report.clash("rules", `${vendor.name} brings something ${hall.name} does not allow`, [
          { who: vendor.name, text: `We bring: ${list(vendor.needs.brings.map(sayThing))}.` },
          { who: hall.name, text: `Not allowed here: ${list(hall.provides.forbids.map(sayThing))}.` },
        ], list(banned.map(sayThing)), [
          { who: vendor.name, vendor: vendor.id, ask: `The hall does not allow ${list(banned.map(sayThing))}. Can you work without it?`, field: "needs.brings", value: vendor.needs.brings.filter((thing) => !banned.includes(thing)) },
          { who: hall.name, vendor: hall.id, ask: `Our ${vendor.trade} brings ${list(banned.map(sayThing))}. Is there a place or a way you allow it?`, field: "provides.forbids", value: hall.provides.forbids.filter((thing) => !banned.includes(thing)) },
        ], [vendor.id, hall.id]);
      } else {
        report.agree("rules", `${hall.name} allows everything ${vendor.name} brings.`, [vendor.id, hall.id]);
      }
    }
  }
}

// What each trade is normally asked. A missing answer becomes a question, not a pass.
const EXPECTED = {
  hall: [
    ["provides.opensBefore", "when it opens", "How long before the ceremony can our vendors come in?"],
    ["provides.seats", "how many it seats", "How many guests can you seat?"],
    ["provides.powerKw", "how much power it has", "How much power can our vendors use, in kW?"],
  ],
  caterer: [
    ["needs.minGuests", "its minimum order", "What is your minimum order?"],
    ["needs.setup", "how long it needs to set up", "How long do you need in the kitchen before the ceremony?"],
  ],
  decorator: [
    ["needs.setup", "how long it needs to set up", "How long do you need to set up?"],
    ["needs.readyBefore", "when the stage is finished", "How long before the ceremony is the stage finished?"],
  ],
  photographer: [
    ["needs.stageBefore", "when it needs the finished stage", "How long before the ceremony do you need the finished stage?"],
  ],
};

function checkSilence(vendors, report) {
  for (const vendor of vendors) {
    for (const [field, words, ask] of Object.hasOwn(EXPECTED, vendor.trade) ? EXPECTED[vendor.trade] : []) {
      const [group, key] = field.split(".");
      if (vendor[group][key] === undefined) report.unknown(key, `${vendor.name} has not said ${words}.`, ask, [vendor.id]);
    }
  }
}

/**
 * Compare a plan with every vendor's terms.
 * :param plan: A plan that passed readPlan().
 * :param vendors: Terms that passed readTerms(), with any agreements applied.
 * :return: {clashes, agreements, unknowns}. Clashes about dates and people come first,
 *   because they can change everything after them.
 */
export function checkPlan(plan, vendors) {
  const report = new Report();
  checkDates(plan, vendors, report);
  checkGuests(plan, vendors, report);
  checkAccess(plan, vendors, report);
  checkStage(plan, vendors, report);
  checkMeal(plan, vendors, report);
  checkPower(vendors, report);
  checkRules(vendors, report);
  checkSilence(vendors, report);
  return { clashes: report.clashes, agreements: report.agreements, unknowns: report.unknowns };
}
