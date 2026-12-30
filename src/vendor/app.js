// The vendor's page: the day check and the drawing. The assistant is mounted by site.js.
import { answerDay } from "./answer.js";
import { TERMS } from "./terms.js";
import { drawScene } from "./scene.js";

const line = (tag, text, className) => {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
};

function showAnswer(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const out = document.querySelector("#day-answer");
  const answer = answerDay(TERMS, { date: form.date.value, guests: Number(form.guests.value), start: form.start.value });
  form.querySelectorAll("[aria-invalid]").forEach((field) => field.removeAttribute("aria-invalid"));
  if (!answer.ok) {
    form.elements[answer.field]?.setAttribute("aria-invalid", "true");
    out.replaceChildren(line("p", answer.reason, "no"));
    return;
  }
  const verdict = answer.suitsYourDay ? `Yes, ${answer.dateInWords} works for us.` : answer.problems.join(" ");
  const list = document.createElement("ul");
  const clock = answer.facts.filter((fact) => fact.startsWith("We "));
  list.append(...clock.map((fact) => line("li", fact)));
  out.replaceChildren(line("p", verdict, answer.suitsYourDay ? "yes" : "no"), list);
}

document.querySelector("#day-form").addEventListener("submit", showAnswer);
drawScene(document.querySelector("#scene"), TERMS);
