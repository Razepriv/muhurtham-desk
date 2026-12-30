// Moves the drawing with its slider. Each drawing is complete without this script.
import { sayClock, sayLength } from "./checker/clash-checker.js";

const say = (scene, text) => { scene.querySelector("output").textContent = text; };

const DRAW = {
  // Fill the seats one guest at a time. Guests without a seat wait outside the door.
  hall(scene, terms, guests) {
    const { seats, diningSeats } = terms.provides;
    scene.querySelectorAll("[data-seat]").forEach((seat) => seat.classList.toggle("on", Number(seat.dataset.seat) <= guests));
    const spare = seats - guests;
    const sittings = Math.ceil(guests / diningSeats);
    say(scene, `${guests} guests. ${spare < 0 ? `${-spare} have no seat.` : `${spare} seats are free.`} The dining hall needs ${sittings} sitting${sittings === 1 ? "" : "s"}.`);
  },
  caterer(scene, terms, step) {
    let name = "An empty leaf, washed, with the tip to the left.";
    scene.querySelectorAll("[data-step]").forEach((item) => {
      item.classList.toggle("on", Number(item.dataset.step) <= step);
      if (Number(item.dataset.step) === step) name = `${step} of 12: ${item.dataset.name}.`;
    });
    say(scene, name);
  },
  decorator(scene, terms, hour) {
    let name = "Before we arrive, the stage is bare.";
    scene.querySelectorAll("[data-step]").forEach((part) => {
      part.classList.toggle("on", Number(part.dataset.step) <= hour);
      if (Number(part.dataset.step) === hour) name = part.dataset.name;
    });
    const start = 450 - terms.needs.readyBefore - terms.needs.setup;
    say(scene, hour ? `Hour ${hour}, until ${sayClock(start + hour * 60)}: ${name}.` : `${name} For a 7:30 am muhurtham we start at ${sayClock(start)}.`);
  },
  photographer(scene, terms, minutes) {
    const left = 90 - minutes;
    scene.style.setProperty("--t", String(minutes / 90));
    const now = left > 60 ? "We set up lights and cameras."
      : left > 30 ? "The finished stage, empty. These are the only minutes without people in the frame."
      : left > 0 ? "The first guests arrive, and we move to the family."
      : "The muhurtham starts.";
    say(scene, left ? `${sayLength(left)} before. ${now}` : now);
  },
};

export function drawScene(scene, terms) {
  const slider = scene?.querySelector("input[type=range]");
  const draw = DRAW[terms.id];
  if (!slider || !draw) return;
  const update = () => draw(scene, terms, Number(slider.value));
  slider.addEventListener("input", update);
  update();
}
