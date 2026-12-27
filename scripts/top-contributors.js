import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// only the bundled scripts count, scripts/global is left out on purpose
const SRC_DIR = path.join(__dirname, "src");
// the repo owner does not appear on his own leaderboard
const EXCLUDED = ["staleroot"];
const MARKERS = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];

/** The authors named by one script; co-authors are split on commas and deduplicated. */
function authorsOf(file) {
    const line = readFileSync(file, "utf8").split("\n").slice(0, 10).find(l => l.startsWith("// author: "));
    if (line === undefined) return [];
    return [...new Set(line.slice("// author: ".length).split(",").map(a => a.trim()).filter(Boolean))];
}

const counts = new Map();
if (existsSync(SRC_DIR)) {
    readdirSync(SRC_DIR)
        .filter(f => f.endsWith(".js"))
        .forEach(f => {
            for (const author of authorsOf(path.join(SRC_DIR, f))) {
                if (EXCLUDED.some(name => name.toLowerCase() === author.toLowerCase())) continue;
                counts.set(author, (counts.get(author) ?? 0) + 1);
            }
        });
}

// most scripts first, ties broken alphabetically
const ranked = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10);

const lines = ["🏆 Top 10 Contributors", ""];
ranked.forEach(([author, n], i) => {
    lines.push(`${MARKERS[i]} ${author} — ${n} ${n === 1 ? "script" : "scripts"}`);
    if (i < ranked.length - 1) lines.push("");
});
console.log(lines.join("\n"));