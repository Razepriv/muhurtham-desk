import { sayClock } from "../../checker/clash-checker.js";

const START = 7 * 60 + 30;
const picture = (name, alt = "") => `<picture class="${name}"><source media="(max-aspect-ratio:3/4)" srcset="art/${name}-tall.webp"><img src="art/${name}.webp" width="1672" height="941" alt="${alt}"></picture>`;

export default {
  network: "vidiyal_frames", front: "vidiyal_assistant", tradeWord: "wedding photographer",
  heading: "Vidiyal Frames", preload: "khand-latin-300.woff2",
  description: "Ask Vidiyal Frames when it needs the finished stage, how long it sets up, and which dates are free.",
  lead: "Wedding photography for early muhurthams. We need the finished stage, with nobody on it, one hour before.",
  dayHeading: "Are we free on your day?", termsHeading: "What we need on the day",
  assistantLead: "It can check your date, and tell you when we arrive and when we need the stage.",
  greeting: "I can check whether Vidiyal Frames is free on your date, when we arrive and when we need the finished stage. This is a demo photographer, so nothing can be booked.",
  agentDescription: "Answers for Vidiyal Frames, a demo wedding photographer: free dates, set-up time, when it needs the finished stage, power and equipment.",
  agentRole: "You answer for a wedding photographer: free dates, set-up time, when the finished stage is needed, packing-up time, power and equipment.",
  samples: ["Are you free on 14 February 2027 for 340 guests, with the muhurtham at 7:30 am?", "When do you need the stage?", "Which dates are you booked?", "Can you send us the photos the same day?"],
  colors: { ground: "#0b0a0d", primary: "#ffb37a" },
  // The view through the camera, from the first light to the muhurtham. One tripod, three hours of light.
  scene({ name, needs }) {
    const stage = START - needs.stageBefore;
    return `<div class="view">${picture("dark")}${picture("rise", "A stone mandapam at the edge of a temple tank at sunrise, with jasmine and marigold between its pillars and one brass lamp. Nobody is on it.")}${picture("day")}
<div class="soft"></div>
<h1>${name}</h1>
<div class="focus" aria-hidden="true"></div>
<ol class="light"><li>We set up lights and cameras.</li><li>The finished stage, with nobody on it. We need it at ${sayClock(stage).replace(" ", "&nbsp;")}.</li><li>The first guests arrive, and we turn to the family.</li><li>The muhurtham starts.</li></ol>
</div>
<div class="screen">
<p class="time" aria-hidden="true">${sayClock(stage)}</p>
<p class="reading" aria-hidden="true"><span></span><span></span><span></span></p>
<label><span>The last ${needs.setup} minutes before the muhurtham</span><input type="range" min="0" max="${needs.setup}" step="1" value="${needs.setup - needs.stageBefore}"></label>
<button class="shutter" type="button">Take this frame</button>
</div>`;
  },
};
