import { sayClock, sayLength } from "../../checker/clash-checker.js";

const START = 7 * 60 + 30;
const picture = (name, file, alt = "") => `<picture><source media="(max-aspect-ratio:2/3)" srcset="art/${file}-tall.webp"><img class="${name}" src="art/${file}.webp" width="1672" height="940" alt="${alt}"></picture>`;

export default {
  network: "semmaram_hall", front: "semmaram_assistant", tradeWord: "wedding hall",
  heading: "Semmaram Hall", preload: "tiro-tamil-latin-400.woff2",
  description: "Ask when Semmaram Hall opens for your vendors, how many guests it seats, how much power it has and what it does not allow.",
  lead: "A hall with 350 seats and a red-oxide floor. Your vendors can come in six hours before the muhurtham.",
  dayHeading: "Is the hall free on your day?", termsHeading: "What the hall gives you",
  assistantLead: "It can check your date, your guest count and the times the doors open and close.",
  greeting: "I can check whether Semmaram Hall suits your date and guest count, and when your vendors can come in. This is a demo hall, so nothing can be booked.",
  agentDescription: "Answers for Semmaram Hall, a demo wedding hall: free dates, seats, dining seats, opening and closing times, power and house rules.",
  agentRole: "You answer for a wedding hall: free dates, seats, dining seats, when vendors can come in and must leave, power and house rules.",
  samples: ["Are you free on 14 February 2027 for 340 guests, with the muhurtham at 7:30 am?", "When can our decorator come in?", "How many people can eat at the same time?", "Can you hold the date for us?"],
  colors: { ground: "#0c0f17", primary: "#74241a" },
  // Four photographs of one hall, from the night before to the muhurtham. scene.js moves the hour.
  scene({ name, provides }) {
    const opens = sayClock(START - provides.opensBefore);
    const mark = (at, x, y, text) => `<p class="mark" data-at="${at}" style="--x:${x}%;--y:${y}%">${text}</p>`;
    return `<div class="stage">
<div class="frame">${picture("night", "night")}${picture("lamps", "lamps")}${picture("morning", "day")}${picture("wedding", "wedding", "The hall on the wedding morning: rows of chairs with ivory seats, a red floor, and a mandapam of white jasmine in front of the open doors.")}
${mark(1, 44.6, 55, `Open from ${opens}`)}
</div>
<div class="shade"></div>
<div class="words"><h1>${name}</h1>
<ol class="moments"><li>The night before. The doors are shut, and nobody can set up yet.</li><li>We open ${sayLength(provides.opensBefore)} before the muhurtham. Your decorator and your cooks come in.</li><li>Morning comes in through the roof.</li><li>The muhurtham begins, with ${provides.seats} seats facing the stage.</li></ol>
<p class="clock" aria-hidden="true"></p>
<div class="hour"><label><span>The hour of the night</span><input type="range" min="0" max="100" value="0"></label></div></div>
</div>`;
  },
};
