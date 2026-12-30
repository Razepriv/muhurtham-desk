const part = (step, name, body) => `<g data-step="${step}" data-name="${name}">${body}</g>`;
// Flowers strung on a thread that hangs between two points.
const string = (x1, y1, x2, y2, sag, colors, size) => {
  const length = Math.hypot(x2 - x1, y2 - y1) + sag * 1.6;
  const count = Math.round(length / (size * 1.55));
  let out = "";
  for (let n = 0; n <= count; n += 1) {
    const t = n / count;
    out += `<circle cx="${(x1 + (x2 - x1) * t).toFixed(1)}" cy="${(y1 + (y2 - y1) * t + Math.sin(Math.PI * t) * sag).toFixed(1)}" r="${size}" fill="${colors[n % colors.length]}"/>`;
  }
  return out;
};
const plant = (x, flip) => `<g transform="translate(${x} 0) scale(${flip} 1) translate(0 560) scale(.82) translate(0 -560)"><path d="M0 560C6 430-2 320 4 210" stroke="#6f9a3a" stroke-width="20" fill="none"/><g fill="#3f7f34"><path d="M4 214C-50 150-84 160-104 214C-70 190-36 196 4 214Z"/><path d="M4 212C24 130 0 96-34 70C-26 120-30 160 4 212Z"/><path d="M4 214C40 160 66 158 82 190C54 184 34 194 4 214Z"/></g><path d="M6 250c24 10 34 40 26 74c-16-8-30-34-26-74z" fill="#8c1f45"/></g>`;
const lamp = (x) => `<g transform="translate(${x} 0)" fill="#b8860b"><path d="M-22 596h44l-10-14h-24zM-5 470h10v112h-10zM-26 456h52c-4 16-14 20-26 20s-22-4-26-20z"/><circle cy="520" r="11"/><path d="M0 426c10 14 10 24 0 30c-10-6-10-16 0-30z" fill="#ff7a00"/></g>`;

export default {
  network: "sevvanthi_pandhal", front: "sevvanthi_assistant", tradeWord: "wedding decorator",
  heading: "Sevvanthi Pandhal", preload: "kavivanar-latin-400.woff2",
  description: "Ask Sevvanthi Pandhal how long a flower mandapam takes to build, when the stage is finished, and what the team needs from the hall.",
  lead: "We build your mandapam overnight, with fresh flowers on cotton thread and banana fibre. It takes eight hours.",
  dayHeading: "Can we build on your day?", termsHeading: "What our team needs",
  assistantLead: "It can check your date, and tell you when the team arrives and when the stage is finished.",
  greeting: "I can check whether Sevvanthi Pandhal is free on your date, when the team starts and when the stage is finished. This is a demo decorator, so nothing can be booked.",
  agentDescription: "Answers for Sevvanthi Pandhal, a demo wedding decorator: free dates, set-up time, when the stage is finished, packing-up time, power and materials.",
  agentRole: "You answer for a wedding decorator: free dates, how long the mandapam takes to build, when the stage is finished, packing-up time, power and materials.",
  samples: ["Are you free on 14 February 2027 for 340 guests, with the muhurtham at 7:30 am?", "When is the stage finished?", "How long do you need to pack up?", "Can you do it for less money with fewer flowers?"],
  colors: { ground: "#f9c8d6", primary: "#9b0f4e" },
  scene({ needs }) {
    const gold = ["#ff9a00", "#ffb700"];
    const mango = Array.from({ length: 19 }, (_, n) => `<path d="M${118 + n * 20.2} 172c10 14 10 32 0 48c-10-16-10-34 0-48z" fill="${n % 2 ? "#3f7f34" : "#5b9a3f"}"/>`).join("");
    const jasmine = Array.from({ length: 9 }, (_, n) => string(172 + n * 32, 196, 172 + n * 32, n % 2 ? 330 : 390, 0, ["#fffdf2", "#fffdf2", "#fffdf2", "#e5447a"], 5)).join("");
    return `<svg viewBox="0 0 600 660" role="img" aria-label="A flower mandapam: pillars, cloth, banana plants, mango leaves, marigold and jasmine strings, and two brass lamps.">
<text x="0" y="34" font-size="31">${needs.setup / 60} hours to build,</text><text x="0" y="70" font-size="31">done ${needs.readyBefore} minutes before</text>
<path d="M30 598H570" stroke="currentColor" stroke-width="4"/>
<g class="stage">
${part(3, "the silk backdrop", `<path d="M140 176H460V560H140Z" fill="#c21a5c"/><g stroke="#a30f49" stroke-width="5">${Array.from({ length: 9 }, (_, n) => `<path d="M${172 + n * 32} 176V560"/>`).join("")}</g>`)}
${part(1, "the frame and four pillars", `<g fill="#7a1b3c"><path d="M104 172h22v388h-22zM474 172h22v388h-22zM164 172h12v388h-12zM424 172h12v388h-12zM84 150h432v24H84z"/><path d="M300 92l216 58H84z"/></g>`)}
${part(2, "the platform and steps", `<path d="M70 560h460v20H70z" fill="#e9a23b"/><path d="M50 580h500v18H50z" fill="#c97f1f"/>`)}
${part(4, "banana plants on both sides", plant(76, 1) + plant(524, -1))}
${part(5, "mango leaves along the beam", mango)}
${part(6, "marigold strings", string(100, 176, 300, 176, 92, gold, 8) + string(300, 176, 500, 176, 92, gold, 8) + string(84, 150, 300, 92, 0, gold, 8) + string(300, 92, 516, 150, 0, gold, 8) + string(115, 180, 115, 520, 0, gold, 8) + string(485, 180, 485, 520, 0, gold, 8))}
${part(7, "jasmine curtains", jasmine)}
${part(8, "brass lamps, and the last flowers", lamp(222) + lamp(378) + string(230, 604, 370, 604, 14, ["#fffdf2", "#e5447a", "#ff9a00"], 6))}
</g></svg>
<label for="scene-range">Drag through the eight hours</label><input id="scene-range" type="range" min="0" max="8" value="8"><output for="scene-range"></output>`;
  },
};
