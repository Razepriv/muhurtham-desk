import { sayClock } from "../../checker/clash-checker.js";

const START = 7 * 60 + 30;
// The layers of one mandapam, cut from one photograph. Each has its box on that picture.
const PARTS = JSON.parse(await (await import("node:fs/promises")).readFile(new URL("./parts.json", import.meta.url), "utf8"));
const WORK = [
  "The teak platform goes down first, and four posts stand on it.",
  "A young banana plant is tied to each front post.",
  "One thick marigold rope goes along the beam.",
  "Fresh mango leaves hang below it, stem up.",
  "More marigold is wound around the posts, orange and yellow.",
  "Strings of jasmine come down behind, one by one.",
  "The brass lamps are lit. The stage is finished.",
];

export default {
  network: "sevvanthi_pandhal", front: "sevvanthi_assistant", tradeWord: "wedding decorator",
  heading: "Sevvanthi Pandhal", preload: "arima-latin-300-500.woff2",
  description: "Ask Sevvanthi Pandhal how long a flower mandapam takes to build, when the stage is finished, and what the team needs from the hall.",
  lead: "We build your mandapam overnight, with fresh flowers on cotton thread and banana fibre. It takes eight hours.",
  dayHeading: "Can we build on your day?", termsHeading: "What our team needs",
  assistantLead: "It can check your date, and tell you when the team arrives and when the stage is finished.",
  greeting: "I can check whether Sevvanthi Pandhal is free on your date, when the team starts and when the stage is finished. This is a demo decorator, so nothing can be booked.",
  agentDescription: "Answers for Sevvanthi Pandhal, a demo wedding decorator: free dates, set-up time, when the stage is finished, packing-up time, power and materials.",
  agentRole: "You answer for a wedding decorator: free dates, how long the mandapam takes to build, when the stage is finished, packing-up time, power and materials.",
  samples: ["Are you free on 14 February 2027 for 340 guests, with the muhurtham at 7:30 am?", "When is the stage finished?", "How long do you need to pack up?", "Can you do it for less money with fewer flowers?"],
  colors: { ground: "#910142", primary: "#910142" },
  // The bare frame and six layers of flowers. scene.js puts them on, hour by hour.
  scene({ name, needs }) {
    const [first, last] = name.split(" ");
    const layer = ({ id, x, y, w, W, H }) => `<img class="part ${id}" src="art/${id}.webp" width="${W}" height="${H}" alt="" style="left:${x}%;top:${y}%;width:${w}%">`;
    const ends = sayClock(START - needs.readyBefore);
    return `<div class="stage">
<h1><span>${first}</span> <span>${last}</span></h1>
<div class="mandapam" role="img" aria-label="A teak mandapam dressed in marigold, mango leaves and jasmine, with banana plants and two lit brass lamps.">${PARTS.map(layer).join("")}</div>
<div class="told">
<p class="clock" aria-hidden="true">${ends}</p>
<ol>${WORK.map((text) => `<li>${text}</li>`).join("")}</ol>
</div>
<p class="lead">Built through the night with fresh flowers. It takes ${needs.setup / 60} hours, and it is ready ${needs.readyBefore} minutes before the muhurtham.</p>
<label class="thread"><span>The hours of the night</span><input type="range" min="0" max="100" value="100"></label>
</div>`;
  },
};
