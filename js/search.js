import { norm } from "./util.js";

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const allowed = len => (len <= 2 ? 0 : len <= 5 ? 1 : 2);

// Returns [{m, score}] best first. Handles partial names and small spelling mistakes.
export function rank(query, members) {
  const q = norm(query);
  if (!q) return [];
  const qt = q.split(" ");
  const out = [];
  for (const m of members) {
    const n = m.nameLower || norm(m.name);
    const nt = n.split(" ");
    let score = 0;
    if (n === q) score = 100;
    else if (n.startsWith(q)) score = 80;
    else if (nt.some(w => w.startsWith(q))) score = 70;
    else if (n.includes(q)) score = 60;
    else {
      let total = 0, ok = true;
      for (const t of qt) {
        let best = 99;
        for (const w of nt) best = Math.min(best, lev(t, w), lev(t, w.slice(0, t.length)));
        if (best > allowed(t.length)) { ok = false; break; }
        total += best;
      }
      if (ok) score = 40 - total;
    }
    if (score > 0) out.push({ m, score });
  }
  return out.sort((a, b) => b.score - a.score || a.m.nameLower.localeCompare(b.m.nameLower));
}

// Decide what to do with ranked results: nothing found, one clear winner, or ask the owner to pick.
export function decide(results) {
  if (!results.length) return { none: true };
  const top = results[0].score;
  const tied = results.filter(r => r.score === top);
  if (tied.length === 1) return { pick: tied[0].m };
  return { many: results.slice(0, 6).map(r => r.m) };
}
