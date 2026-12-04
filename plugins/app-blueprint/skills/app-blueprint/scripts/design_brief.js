// design_brief.js — the ui-ux-pro-max "design system" step without Python.
// Reads ui-ux-pro-max's own data (products, ui-reasoning, colors, styles, typography, motion,
// ux-guidelines, app-interface, stacks/<stack>, references/pro-rules.md) and writes one brief
// that the mockups must follow. When Python is available, prefer:
//   python <ui-ux-pro-max>/scripts/search.py "<query>" --design-system -p "<App>"
// Usage: node design_brief.js "<product type + keywords>" [--out report/design_brief.md] [--stack jetpack-compose]
//        [--product <No>]   (force a product row after checking the matches)
// Finds ui-ux-pro-max in UIUX_PRO_MAX_DIR, ~/.claude/skills, /mnt/skills/*, or ~/.claude/plugins/**.
const fs = require('fs'), path = require('path'), os = require('os');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const query = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!query) { console.error('Usage: node design_brief.js "<product type + keywords>" [--out report/design_brief.md] [--stack jetpack-compose] [--product <No>]'); process.exit(1); }
const OUT = opt('--out'), STACK = opt('--stack', 'jetpack-compose'), FORCE = opt('--product');

// ---------- locate ui-ux-pro-max ----------
function findSkill() {
  const ok = (d) => d && fs.existsSync(path.join(d, 'data', 'products.csv'));
  const home = os.homedir();
  const direct = [process.env.UIUX_PRO_MAX_DIR, path.join(home, '.claude', 'skills', 'ui-ux-pro-max'), '/mnt/skills/user/ui-ux-pro-max', '/mnt/skills/public/ui-ux-pro-max'];
  for (const d of direct) if (ok(d)) return d;
  const roots = [path.join(home, '.claude', 'plugins'), path.join(home, '.claude', 'skills')];
  const walk = (dir, depth) => {
    if (depth > 7) return null;
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
    for (const e of ents) if (e.isDirectory()) {
      const p = path.join(dir, e.name);
      if (e.name === 'ui-ux-pro-max' && ok(p)) return p;
      if (!['node_modules', '.git', 'data', 'scripts', 'references'].includes(e.name)) { const r = walk(p, depth + 1); if (r) return r; }
    }
    return null;
  };
  for (const r of roots) { const f = walk(r, 0); if (f) return f; }
  return null;
}
const SK = findSkill();
if (!SK) { console.error('ui-ux-pro-max not found. Install it (kickoff "install" option) or set UIUX_PRO_MAX_DIR to its folder.'); process.exit(1); }
const D = path.join(SK, 'data');

// ---------- CSV ----------
function csv(file) {
  const t = fs.readFileSync(file, 'utf8'); const R = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); R.push(row); row = []; f = ''; } else f += c;
  }
  if (f || row.length) { row.push(f); R.push(row); }
  const h = R.shift();
  return R.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()])));
}
const load = (n) => { const f = path.join(D, n); return fs.existsSync(f) ? csv(f) : []; };
const words = (s) => String(s || '').toLowerCase().match(/[a-z0-9]{3,}/g) || [];
const qw = [...new Set(words(query))];
// BM25 over the same columns ui-ux-pro-max's core.py searches, so matches agree with its search.py
function bm25(rows, cols, queryText, k1 = 1.5, b = 0.75) {
  const docs = rows.map((r) => words(cols.map((c) => r[c]).join(' ')));
  const N = docs.length, avg = docs.reduce((s, d) => s + d.length, 0) / (N || 1);
  const df = {}; docs.forEach((d) => new Set(d).forEach((w) => { df[w] = (df[w] || 0) + 1; }));
  const q = [...new Set(words(queryText))];
  return rows.map((r, i) => {
    const d = docs[i], tf = {}; d.forEach((w) => { tf[w] = (tf[w] || 0) + 1; });
    const s = q.reduce((acc, w) => { if (!tf[w]) return acc; const idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5)); return acc + idf * (tf[w] * (k1 + 1)) / (tf[w] + k1 * (1 - b + b * d.length / avg)); }, 0);
    return { r, s: Math.round(s * 100) / 100 };
  }).sort((x, y) => y.s - x.s);
}

// ---------- product match (verify fit; retry once with a narrower query if off-topic) ----------
const products = load('products.csv');
const scored = bm25(products, ['Product Type', 'Keywords', 'Primary Style Recommendation', 'Key Considerations'], query).map(({ r, s }) => ({ p: r, s }));
const prod = FORCE ? products.find((p) => p.No === String(FORCE)) : scored[0] && scored[0].s > 0 ? scored[0].p : null;
if (!prod) { console.error(`No product match for "${query}". Retry once with a narrower query (product type + 2–4 keywords). If still none, use the priority table in ui-ux-pro-max SKILL.md and say it is a fallback.`); process.exit(2); }
const reason = load('ui-reasoning.csv').find((r) => r.No === prod.No) || {};
const color = load('colors.csv').find((r) => r.No === prod.No) || {};

// ---------- styles named by the product row ----------
const styles = load('styles.csv');
const styleNames = `${prod['Primary Style Recommendation']} + ${prod['Secondary Styles']}`.split(/\+|,/).map((s) => s.trim()).filter(Boolean);
const styleRows = styleNames.map((n) => styles.find((s) => s['Style Category'].toLowerCase() === n.toLowerCase()) || styles.find((s) => s['Style Category'].toLowerCase().startsWith(n.toLowerCase()))).filter(Boolean);
const mobileStyles = styles.filter((s) => s.Type === 'Mobile' || s.Type === 'Platform/Material').map((s) => s['Style Category']);

// ---------- typography ----------
// same query as design_system.py: typography mood + the request, over its typography search columns
const typo = bm25(load('typography.csv'), ['Font Pairing Name', 'Category', 'Mood/Style Keywords', 'Best For', 'Heading Font', 'Body Font'], `${reason.Typography_Mood || ''} ${query}`)
  .slice(0, 3).map(({ r, s }) => ({ t: r, s }));

// ---------- motion ----------
const tier = /motion-driven|animation/i.test(prod['Primary Style Recommendation']) ? 'Standard' : 'Subtle';
const motion = load('motion.csv').filter((m) => m['Intensity Tier'] === 'Subtle' || m['Intensity Tier'] === tier).slice(0, 8);

// ---------- contrast ----------
const hex = (h) => { const m = String(h).match(/^#?([0-9a-f]{6})$/i); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) : null; };
const lum = (c) => { const v = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const A = hex(a), B = hex(b); if (!A || !B) return null; const [x, y] = [lum(A), lum(B)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const pairs = [['Foreground', 'Background'], ['Card Foreground', 'Card'], ['Muted Foreground', 'Background'], ['On Primary', 'Primary'], ['On Secondary', 'Secondary'], ['On Accent', 'Accent'], ['On Destructive', 'Destructive']];

// ---------- rules ----------
const sev = (r) => /critical|high/i.test(r.Severity);
const ux = load('ux-guidelines.csv').filter((r) => sev(r) && /all|mobile/i.test(r.Platform));
const app = load('app-interface.csv').filter(sev);
const stackRows = load(path.join('stacks', `${STACK}.csv`)).filter(sev);
const pro = fs.existsSync(path.join(SK, 'references', 'pro-rules.md')) ? fs.readFileSync(path.join(SK, 'references', 'pro-rules.md'), 'utf8') : '';
const checklist = (pro.split(/^## Pre-Delivery Checklist/m)[1] || '').replace(/^[^\n]*\n/, '').trim();

// ---------- write ----------
const L = [];
const line = (s = '') => L.push(s);
line(`# Design brief — "${query}"`);
line(`Source: ui-ux-pro-max data (${path.relative(os.homedir(), SK) || SK}). Every mockup follows this brief; any deviation goes in the direction's "design decisions" table with a reason (brand, reference-match 80%, a pain point O-ID).`);
line();
line(`## 1. Product match (verify it fits before using)`);
scored.slice(0, 3).forEach(({ p, s }, i) => line(`${i === 0 && !FORCE ? '**→** ' : '- '}#${p.No} ${p['Product Type']} (score ${s}) — ${p.Keywords}`));
if (FORCE) line(`**→ forced #${prod.No} ${prod['Product Type']}**`);
line();
line(`## 2. Design system for #${prod.No} ${prod['Product Type']}`);
line(`- **Style:** ${prod['Primary Style Recommendation']} · secondary: ${prod['Secondary Styles']}`);
line(`- **Pattern:** ${reason.Recommended_Pattern || prod['Landing Page Pattern']}`);
line(`- **Colour mood:** ${reason.Color_Mood || prod['Color Palette Focus']}`);
line(`- **Type mood:** ${reason.Typography_Mood || '—'} · **Effects:** ${reason.Key_Effects || '—'}`);
line(`- **Must include:** ${prod['Key Considerations']}`);
line(`- **Decision rules:** ${reason.Decision_Rules || '—'}`);
line(`- **Anti-patterns (never do):** ${reason.Anti_Patterns || '—'} (severity ${reason.Severity || '—'})`);
line();
line(`## 3. Palette tokens (${color.Notes || 'no notes'}) — adapt hue to the brand, keep the roles and contrast`);
line('| Role | Hex | Role | Hex |'); line('|---|---|---|---|');
const roles = ['Primary', 'On Primary', 'Secondary', 'On Secondary', 'Accent', 'On Accent', 'Background', 'Foreground', 'Card', 'Card Foreground', 'Muted', 'Muted Foreground', 'Border', 'Destructive', 'On Destructive', 'Ring'];
for (let i = 0; i < roles.length; i += 2) line(`| ${roles[i]} | ${color[roles[i]] || '—'} | ${roles[i + 1]} | ${color[roles[i + 1]] || '—'} |`);
line();
line('**Contrast of the data palette** (text needs ≥ 4.5; large text/icons ≥ 3). Recheck after you change any colour:');
pairs.forEach(([a, b]) => { const r = ratio(color[a], color[b]); if (r) line(`- ${a} on ${b}: ${r.toFixed(2)} ${r >= 4.5 ? '✓' : r >= 3 ? '⚠ large text/icons only' : '✗ fix'}`); });
line();
line('## 4. Styles to apply');
styleRows.forEach((s) => {
  line(`### ${s['Style Category']}`);
  line(`- Colours: ${s['Primary Colors']} · ${s['Secondary Colors']}`);
  line(`- Effects & motion: ${s['Effects & Animation']}`);
  line(`- Accessibility: ${s.Accessibility} · Mobile: ${s['Mobile-Friendly']} · Dark: ${s['Dark Mode ✓']}`);
  line(`- Do not use for: ${s['Do Not Use For']}`);
  if (s.Implementation) line(`- Implementation: ${s.Implementation}`);
});
line(`- Mobile/platform styles also available: ${mobileStyles.join(', ')}`);
line();
line('## 5. Type pairings (pick one per direction; check it fits the brand)');
typo.forEach(({ t, s }) => line(`- **${t['Heading Font']} + ${t['Body Font']}** (${t['Font Pairing Name']}, score ${s}) — ${t['Mood/Style Keywords']} · best for ${t['Best For']}`));
line();
line(`## 6. Motion (${tier} tier + Subtle) — use durations/easing as tokens; Compose: tween/spring with the same timing`);
motion.forEach((m) => line(`- ${m.Category} (${m['Intensity Tier']}): ${m.Duration}, ${m.Easing} — do: ${m.Do}; don't: ${m["Don't"]}`));
line();
line(`## 7. UX rules for mobile (Critical/High, ${ux.length})`);
ux.forEach((r) => line(`- [${r.Severity}] ${r.Category} · ${r.Issue}: ${r.Do} — not: ${r["Don't"]}`));
line();
line(`## 8. App interface rules (Critical/High, ${app.length})`);
app.forEach((r) => line(`- [${r.Severity}] ${r.Category} · ${r.Issue}: ${r.Do} — not: ${r["Don't"]}`));
line();
line(`## 9. ${STACK} rules (High, ${stackRows.length}) — for the build plan`);
stackRows.forEach((r) => line(`- ${r.Category} · ${r.Guideline}: ${r.Do} — not: ${r["Don't"]}`));
line();
line('## 10. Pre-delivery checklist (ui-ux-pro-max pro-rules.md) — run on every mockup, record the result in the report');
line(checklist || '(pro-rules.md not found: use ui-ux-pro-max SKILL.md "Before Delivering App UI")');
const md = L.join('\n') + '\n';
if (OUT) { fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true }); fs.writeFileSync(OUT, md); }
console.log(`#${prod.No} ${prod['Product Type']} · style: ${prod['Primary Style Recommendation']} · ${styleRows.length} styles · ${typo.length} type pairs · ${ux.length + app.length} UX rules · ${stackRows.length} ${STACK} rules${OUT ? ` → ${OUT}` : ''}`);
if (!OUT) process.stdout.write(md);
