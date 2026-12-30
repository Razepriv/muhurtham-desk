const seat = (n, x, y, r = 5) => `<circle data-seat="${n}" cx="${x}" cy="${y}" r="${r}"/>`;

export default {
  network: "semmaram_hall", front: "semmaram_assistant", tradeWord: "wedding hall",
  heading: "Semmaram Hall", preload: "rozha-latin-400.woff2",
  description: "Ask when Semmaram Hall opens for your vendors, how many guests it seats, how much power it has and what it does not allow.",
  lead: "A hall with 350 seats and a red-oxide floor. Your vendors can come in six hours before the muhurtham.",
  dayHeading: "Is the hall free on your day?", termsHeading: "What the hall gives you",
  assistantLead: "It can check your date, your guest count and the times the doors open and close.",
  greeting: "I can check whether Semmaram Hall suits your date and guest count, and when your vendors can come in. This is a demo hall, so nothing can be booked.",
  agentDescription: "Answers for Semmaram Hall, a demo wedding hall: free dates, seats, dining seats, opening and closing times, power and house rules.",
  agentRole: "You answer for a wedding hall: free dates, seats, dining seats, when vendors can come in and must leave, power and house rules.",
  samples: ["Are you free on 14 February 2027 for 340 guests, with the muhurtham at 7:30 am?", "When can our decorator come in?", "How many people can eat at the same time?", "Can you hold the date for us?"],
  colors: { ground: "#4a130c", primary: "#8f2a16" },
  // Exactly as many marks as the hall has seats.
  scene({ provides }) {
    const seats = [];
    const perRow = 14;
    for (let n = 1; n <= provides.seats; n += 1) {
      const column = (n - 1) % perRow;
      const row = Math.floor((n - 1) / perRow);
      seats.push(seat(n, 52 + column * 22 + (column > 6 ? 26 : 0), 176 + row * 16.4));
    }
    const outside = [];
    for (let n = 1; n <= 150; n += 1) outside.push(seat(provides.seats + n, 62 + ((n - 1) % 30) * 16.4, 700 + Math.floor((n - 1) / 30) * 15));
    const dining = [];
    for (let n = 0; n < provides.diningSeats; n += 1) dining.push(`<circle cx="${451 + (n % 4) * 30 + (n % 4 > 1 ? 6 : 0)}" cy="${182 + Math.floor(n / 4) * 13.4}" r="3.6"/>`);
    return `<svg viewBox="0 0 600 772" role="img" aria-label="Plan of the hall: ${provides.seats} seats facing the stage, a dining hall for ${provides.diningSeats}, and the doors at the bottom.">
<g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="square"><path d="M150 620H24V24H576V620H290"/><path d="M414 150V590" stroke-width="3"/></g>
<g fill="none" stroke="var(--mark)" stroke-width="7"><path d="M150 620l-44 48M290 620l44 48"/></g>
<rect x="110" y="48" width="230" height="78" fill="var(--mark)"/><text x="225" y="98" text-anchor="middle" font-size="30" style="fill:var(--ground)">Stage</text>
<text x="400" y="76" font-size="25">${provides.powerKw} kW</text><text x="400" y="106" font-size="25">of power</text>
<g class="seats">${seats.join("")}</g><g class="outside">${outside.join("")}</g>
<g fill="currentColor">${dining.join("")}</g>
<text x="0" y="0" font-size="24" transform="translate(436 158)">Dining, ${provides.diningSeats}</text>
<text x="600" y="704" text-anchor="end" font-size="24">Doors open ${provides.opensBefore / 60} hours before</text>
</svg>
<label for="scene-range">Drag to seat your guests</label><input id="scene-range" type="range" min="0" max="500" value="340"><output for="scene-range"></output>`;
  },
};
