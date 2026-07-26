import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, "problems");
const colors = {
  R: "#d9473f",
  G: "#2a9d6f",
  B: "#2f70d0"
};
const capacities = [3, 2, 1];
const pegX = [310, 500, 690];

function parseState(value) {
  return value.split("|").map((peg) => [...peg]);
}

function tower(state, centerY) {
  const pegs = parseState(state);
  const baseline = centerY + 112;
  const rods = capacities
    .map((capacity, index) => {
      const top = baseline - capacity * 64 - 18;
      return `<line x1="${pegX[index]}" y1="${baseline}" x2="${pegX[index]}" y2="${top}" stroke="#20252b" stroke-width="12" stroke-linecap="round"/>`;
    })
    .join("");
  const balls = pegs
    .flatMap((peg, pegIndex) =>
      peg.map((color, level) => {
        const cy = baseline - 34 - level * 64;
        return `<circle cx="${pegX[pegIndex]}" cy="${cy}" r="29" fill="${colors[color]}" stroke="#171a1f" stroke-width="5"/>`;
      })
    )
    .join("");
  return `<line x1="225" y1="${baseline + 8}" x2="775" y2="${baseline + 8}" stroke="#20252b" stroke-width="14" stroke-linecap="round"/>${rods}${balls}`;
}

function svg(problemId, startState, goalState) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="650" viewBox="0 0 1000 650">
  <rect width="1000" height="650" fill="#ffffff"/>
  <text x="500" y="42" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="#20252b">GOAL</text>
  ${tower(goalState, 110)}
  <line x1="140" y1="325" x2="860" y2="325" stroke="#cfd4da" stroke-width="3"/>
  <text x="500" y="372" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="#20252b">START</text>
  ${tower(startState, 432)}
  <text x="965" y="626" text-anchor="end" font-family="Arial, sans-serif" font-size="15" fill="#7a828b">${problemId}</text>
</svg>`;
}

function goalSvg(problemId, goalState) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="650" viewBox="0 0 1000 650">
  <rect width="1000" height="650" fill="#ffffff"/>
  <text x="500" y="105" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#20252b">GOAL</text>
  ${tower(goalState, 235)}
  <text x="965" y="626" text-anchor="end" font-family="Arial, sans-serif" font-size="15" fill="#7a828b">${problemId}</text>
</svg>`;
}

const lines = (await readFile(path.join(root, "problems.csv"), "utf8"))
  .trim()
  .split(/\r?\n/)
  .slice(1);
await mkdir(output, { recursive: true });
for (const line of lines) {
  const [, problemId, , startState, goalState] = line.split(",");
  await writeFile(
    path.join(output, `${problemId}.svg`),
    svg(problemId, startState, goalState),
    "utf8"
  );
  await writeFile(
    path.join(output, `${problemId}_goal.svg`),
    goalSvg(problemId, goalState),
    "utf8"
  );
}
console.log(`Generated ${lines.length * 2} Tower of London SVG assets.`);
