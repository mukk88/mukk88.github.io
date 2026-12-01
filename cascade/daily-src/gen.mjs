// Pregenerate Clue Cascade daily puzzles with the page's own generator.
// Usage: node gen.mjs <cascade/index.html> <facts.json> <out daily.js>
import fs from 'node:fs';
const [,, pagePath, factsPath, outPath] = process.argv;
const lines = fs.readFileSync(pagePath, 'utf8').split('\n');
const startIdx = lines.findIndex(l => l.startsWith('function start(CORPUS){'));
const callIdx = lines.findIndex(l => l.startsWith('start({'));
// body of start() without its final closing brace
const body = lines.slice(startIdx + 1, callIdx - 1).join('\n');
const call = lines[callIdx];
const CORPUS = JSON.parse(call.slice('start('.length, call.lastIndexOf(')')));

// Minimal stand-in DOM so the page script can run its setup code.
const any = () => new Proxy(function () {}, {
  get: (t, k) => k === Symbol.toPrimitive ? () => '' : (k === 'length' ? 0 : any()),
  set: () => true, apply: () => any(), construct: () => any(),
});
globalThis.document = any(); globalThis.window = any(); globalThis.history = any();
globalThis.location = { hash: '', pathname: '/', search: '' };
globalThis.localStorage = { getItem: () => null, setItem() {} };

const exportLine = `
return { gen(s, seed, d){ diff=d; rand=seeded(seed); const r=makeNode(s); generatePuzzle(r); rand=Math.random; return r; }, slots, CORPUS };`;
// stop before the page's startup (loadHash/loadExample) runs
const cut = body.indexOf('renderExamples();\nfunction loadHash');
const api = new Function('CORPUS', body.slice(0, cut) + exportLine)(CORPUS);

// compact form: per hidden word [token index, prefix length, core length, clue index, children]
function pack(node) {
  const out = [];
  node.tokens.forEach((t, i) => {
    if (!t.exp) return;
    const e = t.exp;
    out.push([i, e.pre.length, e.core.length, e.ci, pack(e.child)]);
  });
  return out;
}
function depth(node) { let d = 0; node.tokens.forEach(t => { if (t.exp) d = Math.max(d, 1 + depth(t.exp.child)); }); return d; }
function rootHidden(node) { return node.tokens.filter(t => t.exp).length; }

// fixed shuffle so day order is stable but not grouped by topic
function seeded(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const facts = JSON.parse(fs.readFileSync(factsPath, 'utf8'));
const r = seeded(20261201);
for (let i = facts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [facts[i], facts[j]] = [facts[j], facts[i]]; }

const DIFF = process.env.DIFF || 'medium';
const puzzles = [], stats = { clues: [], depth: [], retries: 0, weak: [] };
facts.forEach((s, k) => {
  let best = null;
  for (let attempt = 0; attempt < 20; attempt++) {
    const seed = 1000 + k * 37 + attempt;
    const root = api.gen(s, seed, DIFF);
    const n = api.slots(root).length, h = rootHidden(root), d = depth(root);
    const score = Math.min(h, 5) * 10 + Math.min(n, 12);
    if (!best || score > best.score) best = { root, n, h, d, score };
    if (h >= 4 && n >= 8 && d >= 2) break;
    stats.retries++;
  }
  if (best.h < 3 || best.n < 6) stats.weak.push({ k, s, hidden: best.h, clues: best.n });
  stats.clues.push(best.n); stats.depth.push(best.d);
  puzzles.push([s, pack(best.root)]);
});
const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
fs.writeFileSync(outPath,
  '// Clue Cascade daily puzzles, pregenerated. Each entry: [sentence, hidden words]\n' +
  '// hidden word = [token index, prefix length, word length, clue index, nested hidden words]\n' +
  'window.CC_DAILY=' + JSON.stringify(puzzles) + ';\n');
console.log(JSON.stringify({ puzzles: puzzles.length, difficulty: DIFF, avgClues: avg(stats.clues), minClues: Math.min(...stats.clues), avgDepth: avg(stats.depth), retries: stats.retries, weak: stats.weak.length, bytes: fs.statSync(outPath).size }));
for (const w of stats.weak.slice(0, 20)) console.log('weak:', JSON.stringify(w));
