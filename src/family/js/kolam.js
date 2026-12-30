// Draws a kolam: one line that winds around every dot and closes on itself. The line has
// one gap for each open clash, so it closes only when nothing clashes.
const NS = "http://www.w3.org/2000/svg";
const COLUMNS = 7;
const ROWS = 4;

// The line runs at 45 degrees and turns at the edges, like a ball in a box. It visits the
// whole grid in one loop because COLUMNS and ROWS share no factor.
function points() {
  const width = 2 * COLUMNS;
  const height = 2 * ROWS;
  const out = [];
  let x = 1; let y = 0; let dx = 1; let dy = 1;
  do {
    out.push([x, y]);
    if (x + dx < 0 || x + dx > width) dx = -dx;
    if (y + dy < 0 || y + dy > height) dy = -dy;
    x += dx; y += dy;
  } while (!(x === 1 && y === 0));
  return out;
}

const make = (tag, attributes) => {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
};

export function drawKolam(svg) {
  const line = points();
  const middle = ([ax, ay], [bx, by]) => `${(ax + bx) / 2} ${(ay + by) / 2}`;
  let path = `M${middle(line.at(-1), line[0])}`;
  for (let n = 0; n < line.length; n += 1) path += `Q${line[n].join(" ")} ${middle(line[n], line[(n + 1) % line.length])}`;
  svg.setAttribute("viewBox", `-.4 -.4 ${2 * COLUMNS + 0.8} ${2 * ROWS + 0.8}`);
  for (let row = 0; row < ROWS; row += 1) for (let column = 0; column < COLUMNS; column += 1) svg.append(make("circle", { cx: 2 * column + 1, cy: 2 * row + 1, r: 0.17 }));
  svg.append(make("path", { d: path, pathLength: 1000, class: "kolam-line" }));
}

/** Show how far the desk is: null before any vendor answered, else the number of open clashes. */
export function setKolam(svg, clashes) {
  const line = svg.querySelector(".kolam-line");
  if (clashes === null) {
    line.style.strokeDasharray = "0 1000";
    line.style.opacity = "0";
    svg.setAttribute("aria-label", "A kolam's dots, waiting for its line.");
    return;
  }
  line.style.opacity = "1";
  if (clashes === 0) {
    line.style.strokeDasharray = "1000 0";
  } else {
    const gap = Math.min(34, 400 / clashes);
    line.style.strokeDasharray = `${1000 / clashes - gap} ${gap}`;
  }
  svg.setAttribute("aria-label", clashes ? `A kolam with ${clashes} gap${clashes === 1 ? "" : "s"} in its line, one for each clash.` : "A finished kolam: its line is closed.");
}
