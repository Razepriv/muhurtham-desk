// One night in the hall. Scrolling, or the slider, moves the hour from the night before to
// the muhurtham. Without this script the page shows the finished hall with every fact.
import { sayClock } from "./checker/clash-checker.js";

const START = 7 * 60 + 30;
const ramp = (value, from, to) => Math.min(1, Math.max(0, (value - from) / (to - from)));

export function drawScene(scene, terms) {
  const slider = scene?.querySelector("input[type=range]");
  if (!slider) return;
  const opens = START - terms.provides.opensBefore;
  const [lamps, morning, wedding] = ["lamps", "morning", "wedding"].map((name) => scene.querySelector(`.${name}`));
  const stage = scene.querySelector(".stage");
  const frame = scene.querySelector(".frame");
  const clock = scene.querySelector(".clock");
  const moments = [...scene.querySelectorAll(".moments li")];
  const marks = [...scene.querySelectorAll(".mark")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // At which share of the way each hour is reached.
  const way = [[0, opens - 150], [0.28, opens], [0.58, 6 * 60], [0.86, START], [1, START]];

  function hourAt(share) {
    const next = Math.max(1, way.findIndex(([at]) => at >= share));
    const [[a, first], [b, last]] = [way[next - 1], way[next]];
    return first + (last - first) * ramp(share, a, b);
  }

  function show(share) {
    lamps.style.opacity = ramp(share, 0.2, 0.31);
    morning.style.opacity = ramp(share, 0.48, 0.62);
    wedding.style.opacity = ramp(share, 0.72, 0.87);
    // As the morning comes, the name steps back and leaves the picture free.
    stage.style.setProperty("--calm", ramp(share, 0.5, 0.68).toFixed(3));
    if (!still.matches) frame.style.setProperty("--near", (1 + share * 0.05).toFixed(4));
    const now = share < 0.24 ? 0 : share < 0.55 ? 1 : share < 0.8 ? 2 : 3;
    moments.forEach((moment, index) => moment.classList.toggle("on", index === now));
    marks.forEach((mark) => mark.classList.toggle("on", Number(mark.dataset.at) === now));
    const said = sayClock(Math.round(hourAt(share) / 5) * 5).replace(" the day before", "");
    clock.textContent = said;
    slider.setAttribute("aria-valuetext", said);
  }

  const room = () => scene.offsetHeight - stage.offsetHeight;
  let waiting = false;
  function follow() {
    waiting = false;
    if (room() < 10) return;
    const share = ramp(-scene.getBoundingClientRect().top, 0, room());
    slider.value = String(Math.round(share * 100));
    show(share);
  }
  slider.addEventListener("input", () => {
    const share = Number(slider.value) / 100;
    if (room() >= 10) window.scrollTo({ top: scene.offsetTop + share * room(), behavior: "instant" });
    show(share);
  });
  window.addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(follow); } }, { passive: true });
  window.addEventListener("resize", follow);
  scene.classList.add("live");
  slider.value = "0";
  show(0);
  follow();
}
