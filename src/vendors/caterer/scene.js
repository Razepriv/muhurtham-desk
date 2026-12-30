// The leaf is served once when the page opens, from the salt to the payasam. The slider
// serves it again by hand. Without this script the page shows the full leaf and the order.
export function drawScene(scene) {
  const slider = scene?.querySelector("input[type=range]");
  if (!slider) return;
  const dishes = [...scene.querySelectorAll(".dish")];
  const names = [...scene.querySelectorAll("ol li")].map((item) => item.textContent);
  const now = scene.querySelector(".now");
  let serving = 0;

  function show(step) {
    dishes.forEach((dish) => dish.classList.toggle("on", Number(dish.dataset.step) <= step));
    const said = step ? names[step - 1] : "A clean leaf, with its tip to your left";
    now.textContent = said;
    slider.setAttribute("aria-valuetext", said);
  }
  const stop = () => clearInterval(serving);
  slider.addEventListener("input", () => { stop(); show(Number(slider.value)); });
  slider.addEventListener("pointerdown", stop);
  scene.classList.add("live");

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return show(Number(slider.value));
  let step = 0;
  slider.value = "0";
  show(0);
  const pictures = [...scene.querySelectorAll("img")].map((image) => image.decode().catch(() => {}));
  Promise.all(pictures).then(() => {
    if (Number(slider.value)) return;
    serving = setInterval(() => {
      step += 1;
      slider.value = String(step);
      show(step);
      if (step >= names.length) stop();
    }, 420);
  });
}
