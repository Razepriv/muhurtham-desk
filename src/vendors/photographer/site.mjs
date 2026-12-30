const palm = (x, height, lean) => `<path d="M${x} 430q${lean} -${height / 2} ${lean * 1.5} -${height}" stroke-width="7" fill="none" stroke="var(--dark)"/>${[-150, -120, -80, -45, -15, 200, 170].map((angle) => `<path transform="translate(${x + lean * 1.5} ${430 - height}) rotate(${angle})" d="M0 0q34-20 72 6q-40-6-72-6z" fill="var(--dark)"/>`).join("")}`;

export default {
  network: "vidiyal_frames", front: "vidiyal_assistant", tradeWord: "wedding photographer",
  heading: "Vidiyal Frames", preload: "khand-latin-600.woff2",
  description: "Ask Vidiyal Frames when it needs the finished stage, how long it sets up, and which dates are free.",
  lead: "Wedding photography for early muhurthams. We need the finished stage, with nobody on it, one hour before.",
  dayHeading: "Are we free on your day?", termsHeading: "What we need on the day",
  assistantLead: "It can check your date, and tell you when we arrive and when we need the stage.",
  greeting: "I can check whether Vidiyal Frames is free on your date, when we arrive and when we need the finished stage. This is a demo photographer, so nothing can be booked.",
  agentDescription: "Answers for Vidiyal Frames, a demo wedding photographer: free dates, set-up time, when it needs the finished stage, power and equipment.",
  agentRole: "You answer for a wedding photographer: free dates, set-up time, when the finished stage is needed, packing-up time, power and equipment.",
  samples: ["Are you free on 14 February 2027 for 340 guests, with the muhurtham at 7:30 am?", "When do you need the stage?", "Which dates are you booked?", "Can you send us the photos the same day?"],
  colors: { ground: "#0f1b3d", primary: "#b4430f" },
  scene({ needs }) {
    return `<svg viewBox="0 0 600 500" role="img" aria-label="A mandapam and palm trees at sunrise.">
<defs><linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#27356f"/><stop offset=".55" stop-color="#d9618a"/><stop offset="1" stop-color="#ffb35c"/></linearGradient>
<linearGradient id="morning" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7db9e8"/><stop offset="1" stop-color="#ffe2a6"/></linearGradient><clipPath id="sky"><path d="M0 0H600V500H0Z"/></clipPath></defs>
<g clip-path="url(#sky)"><path d="M0 0H600V500H0Z" fill="#16234f"/><path class="dawn" d="M0 0H600V500H0Z" fill="url(#dawn)"/><path class="morning" d="M0 0H600V500H0Z" fill="url(#morning)"/>
<circle class="sun" cx="420" cy="440" r="46" fill="#fff0c2"/>
<path d="M0 430H600V500H0Z" fill="var(--dark)"/>${palm(70, 220, 16)}${palm(548, 170, -14)}${palm(500, 250, 10)}
<g fill="var(--dark)"><path d="M180 262h200v16H180zM280 222l108 40H172zM192 278h14v156h-14zM354 278h14v156h-14zM236 278h8v156h-8zM316 278h8v156h-8zM168 420h224v14H168z"/></g></g>
<g class="crop" fill="none" stroke="#fff" stroke-width="5"><path d="M132 232v-46h46M382 186h46v46M428 410v46h-46M178 456h-46v-46"/></g>
<text x="20" y="42" font-size="33" fill="#fff" style="fill:#fff">Empty stage, ${needs.stageBefore} minutes before</text>
</svg>
<label for="scene-range">Drag through the last 90 minutes</label><input id="scene-range" type="range" min="0" max="90" step="5" value="35"><output for="scene-range"></output>`;
  },
};
