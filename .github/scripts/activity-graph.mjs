import { writeFileSync } from "node:fs";

const user = process.env.USERNAME;
const token = process.env.GITHUB_TOKEN;

const to = new Date();
const from = new Date(to);
from.setDate(to.getDate() - 30);

const query = `
  query($u: String!, $f: DateTime!, $t: DateTime!) {
    user(login: $u) {
      contributionsCollection(from: $f, to: $t) {
        contributionCalendar {
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query, variables: { u: user, f: from.toISOString(), t: to.toISOString() } }),
});
const json = await res.json();
if (json.errors) throw new Error(JSON.stringify(json.errors));

const days = json.data.user.contributionsCollection.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays);

// Colors (same pastel theme)
const C = { bg: "#fffaf3", text: "#575279", line: "#f9a8d4", point: "#7c9cf5", area: "#fbcfe8", grid: "#ede4dc" };

const W = 850, H = 300, L = 50, R = 25, T = 30, B = 50;
const n = days.length;
const rawMax = Math.max(...days.map((d) => d.contributionCount), 4);
const step = Math.ceil(rawMax / 4);
const max = step * 4;

const x = (i) => L + (i * (W - L - R)) / (n - 1);
const y = (v) => T + (1 - v / max) * (H - T - B);

const pts = days.map((d, i) => [x(i), y(d.contributionCount)]);
const linePath = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
const areaPath = `${linePath} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;

let grid = "";
for (let k = 0; k <= 4; k++) {
  const v = step * k, yy = y(v).toFixed(1);
  grid += `<line x1="${L}" y1="${yy}" x2="${W - R}" y2="${yy}" stroke="${C.grid}" stroke-dasharray="4 4"/>`;
  grid += `<text x="${L - 10}" y="${yy}" text-anchor="end" dominant-baseline="middle">${v}</text>`;
}

let xLabels = "";
days.forEach((d, i) => {
  if (i % 3 === 0 || i === n - 1) {
    xLabels += `<text x="${x(i).toFixed(1)}" y="${H - B + 22}" text-anchor="middle">${Number(d.date.slice(8))}</text>`;
  }
});

const dots = pts
  .map(([px, py], i) => `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="${C.point}"><title>${days[i].date}: ${days[i].contributionCount}</title></circle>`)
  .join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <style>text{font:12px -apple-system,Segoe UI,Helvetica,Arial,sans-serif;fill:${C.text}}</style>
  <rect width="${W}" height="${H}" rx="12" fill="${C.bg}"/>
  <g>${grid}</g>
  <path d="${areaPath}" fill="${C.area}" opacity="0.6"/>
  <path d="${linePath}" fill="none" stroke="${C.line}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  ${dots}
  <g>${xLabels}</g>
  <text x="${(L + W - R) / 2}" y="${H - 8}" text-anchor="middle" opacity="0.7">Contributions · last 31 days</text>
</svg>`;

writeFileSync("activity-graph.svg", svg);
console.log(`activity-graph.svg written (${n} days, max ${rawMax})`);
