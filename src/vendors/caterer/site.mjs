// Each dish is its own photograph, cut from one picture of the full leaf. The numbers are
// its box on that picture, in percent: left, top, width.
const DISHES = [
  ["salt", "Salt, at the tip"], ["pickle", "Pickle"], ["pachadi", "Sweet pachadi"], ["poriyal", "Bean poriyal"], ["kootu", "Pumpkin kootu"], ["vada", "Vada"],
  ["appalam", "Appalam"], ["banana", "A banana"], ["rice", "Rice, with sambar poured on it"], ["rasam", "Rasam"], ["payasam", "Payasam, to finish"],
];
const BOXES = JSON.parse(await (await import("node:fs/promises")).readFile(new URL("./dishes.json", import.meta.url), "utf8"));

export default {
  network: "ezhu_ilai_kitchen", front: "ezhu_ilai_assistant", tradeWord: "wedding caterer",
  heading: "Ezhu Ilai Kitchen", preload: "rozha-latin-400.woff2",
  description: "Ask Ezhu Ilai Kitchen about its smallest and largest order, how long it needs in the kitchen, and how long one sitting takes.",
  lead: "Wedding meals served on banana leaves, for 400 guests or more. One sitting takes 40 minutes.",
  dayHeading: "Can we cook for your day?", termsHeading: "What the kitchen needs",
  assistantLead: "It can check your date and guest count, and tell you when the cooks arrive.",
  greeting: "I can check whether Ezhu Ilai Kitchen can cook for your date and guest count, and what the cooks need. This is a demo kitchen, so nothing can be booked.",
  agentDescription: "Answers for Ezhu Ilai Kitchen, a demo wedding caterer: free dates, smallest and largest order, cooking time, sitting time, power and equipment.",
  agentRole: "You answer for a wedding caterer: free dates, smallest and largest order, cooking and packing-up time, the length of one sitting, power and equipment.",
  samples: ["Can you cook for 340 guests on 14 February 2027, with the muhurtham at 7:30 am?", "What is your smallest order?", "How long does one sitting take?", "What would 500 plates cost?"],
  colors: { ground: "#fab012", primary: "#fab012" },
  // An empty leaf, and the eleven servings in the order they reach it. scene.js serves them.
  scene({ name, needs }) {
    const dish = ([id], index) => {
      const [x, y, w, W, H] = BOXES[id];
      return `<img class="dish" data-step="${index + 1}" src="art/${id}.webp" width="${W}" height="${H}" alt="" style="left:${x}%;top:${y}%;width:${w}%">`;
    };
    return `<h1>${name}</h1>
<div class="cloth"><div class="leaf" role="img" aria-label="A wedding meal on a banana leaf, seen from above: vegetables, vada, appalam, a banana, rice with sambar, rasam and payasam."><img src="art/leaf.webp" width="1672" height="941" alt="">${DISHES.map(dish).join("")}</div></div>
<div class="serving">
<ol>${DISHES.map(([, said]) => `<li>${said}</li>`).join("")}</ol>
<p class="now"></p>
<label><span>Serve the leaf in order</span><input type="range" min="0" max="${DISHES.length}" value="${DISHES.length}"></label>
<p class="size">We cook for ${needs.minGuests} guests or more. One sitting takes ${needs.sitting} minutes.</p>
</div>`;
  },
};
