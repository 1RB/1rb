// Renders a Monkeytype personal-best card from the official public API.
// Usage: node scripts/monkeytype-svg.mjs <username> <output.svg>
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const [user, out] = process.argv.slice(2);
if (!user || !out) throw new Error("usage: monkeytype-svg.mjs <username> <output.svg>");

const res = await fetch(`https://api.monkeytype.com/users/${encodeURIComponent(user)}/profile`, {
  signal: AbortSignal.timeout(30_000),
});
if (!res.ok) throw new Error(`Monkeytype API returned ${res.status}`);
const { data } = await res.json();
if (!data?.name || !data.personalBests || !data.typingStats) {
  throw new Error("Unexpected Monkeytype API response");
}

// Monkeytype's "terminal" theme
const c = { bg: "#191a1b", panel: "#141516", main: "#79a617", sub: "#7d7f82", text: "#e7eae0" };

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const best = (mode, key) =>
  (data.personalBests[mode]?.[key] ?? []).reduce((a, b) => (a && a.wpm >= b.wpm ? a : b), null);
const text = (x, y, size, fill, value, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(value)}</text>`;
const mid = 'text-anchor="middle"';

const panel = (y, mode, unit, keys) =>
  `<rect x="20" y="${y}" width="380" height="120" rx="8" fill="${c.panel}"/>` +
  keys
    .map((key, i) => {
      const cx = 67.5 + i * 95;
      const pb = best(mode, key);
      return (
        text(cx, y + 28, 12, c.sub, `${key} ${unit}`, mid) +
        text(cx, y + 68, 32, c.text, pb ? Math.round(pb.wpm) : "-", mid) +
        text(cx, y + 96, 14, c.sub, pb ? `${Math.floor(pb.acc)}%` : "-", mid)
      );
    })
    .join("");

const { completedTests, startedTests, timeTyping } = data.typingStats;
const mins = Math.floor(timeTyping / 60);
const joined = new Date(data.addedAt).toLocaleDateString("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
const stats = [
  ["tests started", startedTests.toLocaleString("en-US")],
  ["tests completed", completedTests.toLocaleString("en-US")],
  ["time typing", `${Math.floor(mins / 60)}h ${mins % 60}m`],
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="432" viewBox="0 0 420 432" role="img" aria-label="Monkeytype personal bests for ${esc(data.name)}" font-family="'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
<rect width="420" height="432" rx="12" fill="${c.bg}"/>
${text(24, 48, 28, c.main, data.name)}
${text(24, 74, 12, c.sub, `monkeytype · joined ${joined}`)}
${stats.map(([k, v], i) => text(83 + i * 127, 112, 12, c.sub, k, mid) + text(83 + i * 127, 138, 20, c.text, v, mid)).join("\n")}
${panel(160, "time", "seconds", ["15", "30", "60", "120"])}
${panel(292, "words", "words", ["10", "25", "50", "100"])}
</svg>
`;

await mkdir(dirname(out), { recursive: true });
await writeFile(out, svg);
