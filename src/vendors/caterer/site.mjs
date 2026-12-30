const item = (step, name, body) => `<g data-step="${step}" data-name="${name}">${body}</g>`;
const heap = (x, y, rx, ry, fill, dots = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>${dots}`;
const specks = (x, y, rx, ry, fill, count, seed) => {
  let out = "";
  for (let n = 0; n < count; n += 1) {
    const angle = n * 2.39996 + seed;
    const reach = Math.sqrt((n + 0.5) / count) * 0.86;
    out += `<circle cx="${(x + Math.cos(angle) * rx * reach).toFixed(1)}" cy="${(y + Math.sin(angle) * ry * reach).toFixed(1)}" r="2.6" fill="${fill}"/>`;
  }
  return out;
};

export default {
  network: "ezhu_ilai_kitchen", front: "ezhu_ilai_assistant", tradeWord: "wedding caterer",
  heading: "Ezhu Ilai Kitchen", preload: "baloo-latin-400-800.woff2",
  description: "Ask Ezhu Ilai Kitchen about its smallest and largest order, how long it needs in the kitchen, and how long one sitting takes.",
  lead: "Wedding meals served on banana leaves, for 400 guests or more. One sitting takes 40 minutes.",
  dayHeading: "Can we cook for your day?", termsHeading: "What the kitchen needs",
  assistantLead: "It can check your date and guest count, and tell you when the cooks arrive.",
  greeting: "I can check whether Ezhu Ilai Kitchen can cook for your date and guest count, and what the cooks need. This is a demo kitchen, so nothing can be booked.",
  agentDescription: "Answers for Ezhu Ilai Kitchen, a demo wedding caterer: free dates, smallest and largest order, cooking time, sitting time, power and equipment.",
  agentRole: "You answer for a wedding caterer: free dates, smallest and largest order, cooking and packing-up time, the length of one sitting, power and equipment.",
  samples: ["Can you cook for 340 guests on 14 February 2027, with the muhurtham at 7:30 am?", "What is your smallest order?", "How long does one sitting take?", "What would 500 plates cost?"],
  colors: { ground: "#d6e685", primary: "#1c5a2b" },
  scene({ needs }) {
    let veins = "";
    for (let x = 90; x < 590; x += 13) {
      const half = 150 * Math.min(1, Math.sqrt((x - 14) / 330));
      veins += `<path d="M${x} 260l-26-${half.toFixed(0)}M${x} 260l-26 ${half.toFixed(0)}"/>`;
    }
    const foods = [
      item(1, "salt, at the tip", heap(92, 236, 9, 7, "#fff")),
      item(2, "pickle", heap(136, 214, 17, 13, "#a5281b", specks(136, 214, 17, 13, "#e2632f", 9, 1))),
      item(3, "sweet pachadi", heap(196, 192, 25, 18, "#e58a1f", specks(196, 192, 25, 18, "#ffd071", 10, 2))),
      item(4, "bean poriyal", heap(268, 184, 33, 23, "#2c7a33", specks(268, 184, 33, 23, "#fff6df", 24, 3))),
      item(5, "pumpkin kootu", heap(350, 180, 34, 24, "#f1a81c", specks(350, 180, 34, 24, "#c45f12", 16, 4))),
      item(6, "vada", `<path fill-rule="evenodd" fill="#a85a18" d="M404 184a27 25 0 1 0 54 0a27 25 0 1 0-54 0M423 184a8 7 0 1 0 16 0a8 7 0 1 0-16 0"/>`),
      item(7, "appalam", heap(513, 178, 46, 40, "#f8d98b", specks(513, 178, 46, 40, "#d9a441", 26, 5))),
      item(8, "a banana", `<path fill="#ffd21f" stroke="#7a5a08" stroke-width="3" d="M96 288c22 36 66 52 112 42c5-1 7-9 1-12c-36-2-66-16-86-42c-6-9-32 0-27 12z"/>`),
      item(9, "rice", heap(322, 332, 86, 48, "#fffdf3", specks(322, 332, 86, 48, "#e3dcc0", 70, 6))),
      item(10, "sambar, poured on the rice", heap(322, 324, 47, 25, "#b8491a", specks(322, 324, 47, 25, "#f2b632", 18, 7))),
      item(11, "rasam", heap(458, 336, 34, 28, "#8e2f14", specks(458, 336, 30, 24, "#dd7a2e", 12, 8))),
      item(12, "payasam, to finish", heap(537, 318, 30, 26, "#f6e2bd", specks(537, 318, 28, 24, "#a4551c", 12, 9))),
    ];
    return `<svg viewBox="0 0 600 520" role="img" aria-label="A wedding meal on a banana leaf.">
<text x="600" y="46" text-anchor="end" font-size="34">${needs.minGuests} leaves or more</text>
<path d="M8 260C90 110 330 82 592 96V424C330 438 90 410 8 260Z" fill="#2f8a3b"/>
<g stroke="#257331" stroke-width="2" fill="none" clip-path="url(#leaf)">${veins}</g>
<clipPath id="leaf"><path d="M8 260C90 110 330 82 592 96V424C330 438 90 410 8 260Z"/></clipPath>
<path d="M8 260H592" stroke="#b8d879" stroke-width="7"/>
<g class="food">${foods.join("")}</g>
<text x="0" y="492" font-size="34">${needs.sitting} minutes a sitting</text>
</svg>
<label for="scene-range">Drag to serve the leaf in order</label><input id="scene-range" type="range" min="0" max="12" value="12"><output for="scene-range"></output>`;
  },
};
