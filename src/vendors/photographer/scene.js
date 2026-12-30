// The camera. The slider moves the last ninety minutes before the muhurtham, a click or a
// touch in the picture sets the focus, and the button keeps the frame on the strip below.
// Without this script the page shows the empty stage at sunrise with every fact.
import { sayClock } from "./checker/clash-checker.js";

const START = 7 * 60 + 30;
const NIGHT = 0.36; // Below this much of the sunrise picture, the sky is too dark for dark letters.
const ramp = (value, from, to) => Math.min(1, Math.max(0, (value - from) / (to - from)));
// Plausible settings on a tripod as the light grows.
const SETTINGS = [["1/4 s", "f 2.8", "ISO 1600"], ["1/15 s", "f 2.8", "ISO 800"], ["1/60 s", "f 4", "ISO 400"], ["1/125 s", "f 4", "ISO 200"], ["1/250 s", "f 5.6", "ISO 100"]];

export function drawScene(scene, terms) {
  const slider = scene?.querySelector("input[type=range]");
  if (!slider) return;
  const { setup, stageBefore } = terms.needs;
  const view = scene.querySelector(".view");
  const time = scene.querySelector(".time");
  const reading = [...scene.querySelectorAll(".reading span")];
  const lines = [...scene.querySelectorAll(".light li")];
  const strip = document.querySelector("#strip ol");

  function show(minute) {
    const left = setup - minute;
    const said = sayClock(START - left);
    const rise = ramp(minute, 4, setup - stageBefore);
    scene.style.setProperty("--rise", rise.toFixed(3));
    scene.classList.toggle("night", rise < NIGHT);
    scene.style.setProperty("--day", ramp(minute, setup - stageBefore + 6, setup).toFixed(3));
    const now = left > stageBefore ? 0 : left > stageBefore / 2 ? 1 : left > 0 ? 2 : 3;
    lines.forEach((line, index) => line.classList.toggle("on", index === now));
    SETTINGS[Math.min(4, Math.floor((minute / setup) * 5))].forEach((text, index) => { reading[index].textContent = text; });
    time.textContent = said;
    slider.setAttribute("aria-valuetext", `${said}. ${lines[now].textContent}`);
  }

  const centre = getComputedStyle(view);
  let focus = [parseFloat(centre.getPropertyValue("--x")), parseFloat(centre.getPropertyValue("--y"))];
  function focusAt(x, y) {
    focus = [Math.min(94, Math.max(6, x)), Math.min(90, Math.max(12, y))];
    view.style.setProperty("--x", `${focus[0]}%`);
    view.style.setProperty("--y", `${focus[1]}%`);
  }
  view.addEventListener("pointerdown", (event) => {
    const box = view.getBoundingClientRect();
    focusAt(((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100);
  });
  slider.addEventListener("input", () => show(Number(slider.value)));

  scene.querySelector(".shutter").addEventListener("click", () => {
    const frame = document.createElement("li");
    const film = document.createElement("div");
    film.className = "film";
    film.style.setProperty("--rise", scene.style.getPropertyValue("--rise"));
    film.style.setProperty("--day", scene.style.getPropertyValue("--day"));
    film.style.setProperty("--x", `${focus[0]}%`);
    film.style.setProperty("--y", `${focus[1]}%`);
    film.append(...["dark", "rise", "day"].map((name) => Object.assign(new Image(), { src: `art/${name}.webp`, alt: "", className: name })));
    const words = document.createElement("p");
    words.textContent = `${time.textContent}, your frame`;
    frame.append(film, words);
    strip.querySelectorAll(".yours")[2]?.remove();
    frame.className = "yours";
    strip.prepend(frame);
    document.querySelector("#strip-said").textContent = `Your frame at ${time.textContent} is on the strip.`;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) view.animate([{ opacity: 1 }, { opacity: 0, offset: 0.25 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], { duration: 260 });
  });

  scene.classList.add("live");
  show(Number(slider.value));
}
