// One night of work. Scrolling, or the slider, moves the hour from the first plank to the
// finished stage, and each layer of flowers goes on in the way it is really put on.
// Without this script the page shows the finished mandapam and the whole order of work.
import { sayClock } from "./checker/clash-checker.js";

const START = 7 * 60 + 30;
const ramp = (value, from, to) => Math.min(1, Math.max(0, (value - from) / (to - from)));
// Which part of the night each layer takes.
const LAYERS = { banana: [0.1, 0.18], rope: [0.22, 0.36], mango: [0.36, 0.48], posts: [0.48, 0.66], jasmine: [0.66, 0.86], lamps: [0.9, 0.96] };

export function drawScene(scene, terms) {
  const slider = scene?.querySelector("input[type=range]");
  if (!slider) return;
  const { setup, readyBefore } = terms.needs;
  const stage = scene.querySelector(".stage");
  const clock = scene.querySelector(".clock");
  const lines = [...scene.querySelectorAll("li")];
  const starts = [0, ...Object.values(LAYERS).map(([from]) => from)];

  function show(share) {
    for (const [name, [from, to]] of Object.entries(LAYERS)) stage.style.setProperty(`--put-${name}`, ramp(share, from, to).toFixed(4));
    stage.style.setProperty("--light", ramp(share, 0.3, 1).toFixed(3));
    const now = starts.findLastIndex((from) => share >= from);
    lines.forEach((line, index) => line.classList.toggle("on", index === now));
    const said = sayClock(START - readyBefore - setup + Math.round((share * setup) / 10) * 10).replace(" the day before", "");
    clock.textContent = said;
    slider.setAttribute("aria-valuetext", `${said}. ${lines[now].textContent}`);
  }

  const room = () => scene.offsetHeight - stage.offsetHeight;
  // The last part of the scroll keeps the finished stage in view for a moment.
  const share = () => ramp(-scene.getBoundingClientRect().top, 0, room() * 0.94);
  let waiting = false;
  function follow() {
    waiting = false;
    if (room() < 10) return;
    slider.value = String(Math.round(share() * 100));
    show(share());
  }
  slider.addEventListener("input", () => {
    const at = Number(slider.value) / 100;
    if (room() >= 10) window.scrollTo({ top: scene.offsetTop + at * room() * 0.94, behavior: "instant" });
    show(at);
  });
  window.addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(follow); } }, { passive: true });
  window.addEventListener("resize", follow);
  scene.classList.add("live");
  if (room() < 10) return show(Number(slider.value) / 100);
  follow();
}
