// app-blueprint report kit — reusable pieces for the one-file HTML report.
// Usage (in a run's report/build.js):
//   const kit = require('<skill>/scripts/report_kit.js');
//   const icons = kit.loadIcons('report/icons.json');           // from fetch_icons.js
//   const A = kit.icon(icons, 'solar'), B = kit.icon(icons, 'ph');
//   const html = kit.page({ title, brand, nav: [['verdict','Verdict'], …], body: sectionsHtml,
//                          themes: [kit.theme('dirA', {...}), kit.theme('dirB', {...})], icons, extraCss });
//   fs.writeFileSync('report/<App>-blueprint.html', html);
// Domain components (pads, steps, editor canvas, template cards…) are written in the run's build.js
// on top of the generic ones here; report.css already has generic + music/pad examples.
const fs = require('fs'), path = require('path');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'report-kit', 'report.css'), 'utf8');
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Only stable image URLs become <img>. Notes ("— link only") and hosts whose links expire
// (Mobbin's signed bytescale URLs, Figma Community covers on s3-alpha) become link-only cards.
const EXPIRING_IMG = /bytescale\.mobbin\.com|s3-alpha\.figma\.com\/hub\//;
const imgUrl = (u) => (/^(https?:|data:)/.test(u || '') && !EXPIRING_IMG.test(u) ? u : '');

// ---------- icons ----------
const loadIcons = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
// Inline SVG sprite: every fetched icon becomes <symbol id="<family>-<key>">.
function sprite(icons) {
  let s = '';
  for (const [fam, set] of Object.entries(icons.families || {})) for (const [k, svg] of Object.entries(set)) {
    const vb = (svg.match(/viewBox="([^"]+)"/) || [])[1] || '0 0 24 24';
    s += `<symbol id="${fam}-${k}" viewBox="${vb}">${svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</symbol>`;
  }
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${s}</svg>`;
}
// icon(icons,'solar')('home','cls') → <svg><use href="#solar-home"/></svg> ('' if missing, so mockups never break)
const icon = (icons, fam) => (k, cls = '') => (icons.families?.[fam]?.[k] ? `<svg class="i ${cls}" aria-hidden="true"><use href="#${fam}-${k}"/></svg>` : '');
const emoji3d = (icons, k, size = 84) => (icons.fluent3d?.[k] ? `<img class="f3d" src="${icons.fluent3d[k]}" alt="" width="${size}" height="${size}" onerror="this.style.visibility='hidden'"/>` : '');

// ---------- mockup primitives ----------
// theme(cls, tokens) → CSS for one direction. Tokens: bg s1 s2 ink mut line outline acc acc2 on r pr head body frame frameInk
// line = faint dividers (~1.6:1); outline = control boundaries (chips, fields, ghost buttons) ≥ 3:1 on bg and s1 (ui-ux-pro-max pro-rules)
function theme(cls, t) {
  const f = (x) => `"${x}",system-ui,sans-serif`;
  return `.${cls}{--d-bg:${t.bg};--d-s1:${t.s1};--d-s2:${t.s2};--d-ink:${t.ink};--d-mut:${t.mut};--d-line:${t.line};--d-outline:${t.outline || `color-mix(in srgb,${t.ink} 34%,${t.bg})`};--d-acc:${t.acc};--d-acc2:${t.acc2 || t.acc};--d-on:${t.on || '#fff'};--d-r:${t.r || '14px'};--d-pr:${t.pr || '14px'};--d-head:${f(t.head)};--d-body:${f(t.body)};background:${t.frame || t.bg};color:${t.frameInk || t.ink}}`;
}
const phone = (body, label, ref = '') => `<figure class="ph-wrap"><div class="phone"><div class="sb"><span>9:41</span><span class="sbr">▂▄▆ ■</span></div>${body}</div><figcaption><b>${label}</b>${ref ? `<small>${ref}</small>` : ''}</figcaption></figure>`;
const bnav = (ic, items, active) => `<nav class="bnav">${items.map(([k, t]) => `<div class="${k === active ? 'act' : ''}"><i class="ind">${ic(k)}</i><span>${t}</span></div>`).join('')}</nav>`;
// icon-only control: 40dp visual, 48dp hit area (::after), needs a label for screen readers
const icbtn = (iconHtml, label, cls = '') => `<span class="icbtn ${cls}" role="button" aria-label="${esc(label)}">${iconHtml}</span>`;
const chips = (list, sel = [0]) => `<div class="chips">${list.map((c, i) => `<span class="chip${sel.includes(i) ? ' sel' : ''}">${c}</span>`).join('')}</div>`;
const cover = (p, s = 64, r = 12) => `<div class="cover" style="width:${s}px;height:${s}px;border-radius:${r}px;background:linear-gradient(135deg,${p.c1},${p.c2})"><span class="cl" style="font-size:${s >= 112 ? 16 : s >= 88 ? 12.8 : s >= 64 ? 11.2 : 9.6}px">${esc(p.n)}</span></div>`;
const wave = (n = 36, seed = 3) => `<div class="wave">${Array.from({ length: n }, (_, i) => `<i style="height:${20 + Math.round(70 * Math.abs(Math.sin(i * 0.7 + seed) * Math.cos(i * 0.23)))}%"></i>`).join('')}</div>`;
const plan = (name, price, badge = '', sel = false) => `<div class="plan${sel ? ' sel' : ''}"><b>${name}</b><span>${price}</span>${badge ? `<em class="badge">${badge}</em>` : ''}</div>`;
const sheet = (inner) => `<div class="scr dim"><div class="sheet"><i class="grab"></i>${inner}</div></div>`;
const modal = (inner) => `<div class="scr dim"><div class="modal">${inner}</div></div>`;

// ---------- report pieces ----------
const tag = (t, cls = '') => `<span class="tag ${cls}">${t}</span>`;
const V = tag('verified', 'v'), N = tag('inferred', 'n');
const table = (head, rows) => `<table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const mark = (c) => (c === 'y' ? '<span class="y">✓</span>' : c === 'x' ? '<span class="x">✗</span>' : c === '?' ? '<span class="x">?</span>' : String(c).startsWith('p') ? `<span class="p">paid${String(c).includes(':') ? ' · ' + String(c).split(':')[1] : ''}</span>` : c);
// featureMatrix([['Feature', 'y','x','p:note', 'v1.1'], …], ['App1','App2','App3','Ours'])
const featureMatrix = (rows, cols) => table(['Feature', ...cols], rows.map(([f, ...v]) => [f, ...v.map(mark)]));
// heatmap(rows: [theme, [level0-3, label], …], cols)
const heatmap = (rows, cols) => `<table class="heat"><tr><th>Theme</th>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map(([t, ...cells]) => `<tr><td>${t}</td>${cells.map(([lv, txt]) => `<td class="h${lv}">${txt}</td>`).join('')}</tr>`).join('')}</table>`;
const opp = (id, title, detail) => `<div class="opp"><b class="id">${id}</b><div><b>${title}</b><br/><span class="small">${detail}</span></div></div>`;
// appCard({name, by, verdict, features:[[label, paid?]], good:[], bad:[], better:[], content:'', code:''})
const appCard = (a) => `<article class="app"><h3>${a.name}</h3><p class="verdict">${a.verdict}</p><div class="chipset">${a.features.map(([f, paid]) => `<span class="${paid ? 'paid' : ''}">${f}</span>`).join('')}</div><div class="cols"><div><h4>Where it's good</h4><ul>${a.good.map((x) => `<li>${x}</li>`).join('')}</ul></div><div><h4>Where users get frustrated</h4><ul>${a.bad.map((x) => `<li>${x}</li>`).join('')}</ul></div></div><h4>Where we do better</h4><ul>${a.better.map((x) => `<li>${x}</li>`).join('')}</ul><h4>${a.contentTitle || 'Content & editor approach'}</h4><p>${a.content}</p><h4>Code overview</h4><p>${a.code}</p></article>`;
// references(mdPath): reads the run's refs/references.md table (| key | screen | app | source | image | proof | take |) → grouped thumbnail rows
function references(mdPath, srcResolver = (s) => s) {
  if (!fs.existsSync(mdPath)) throw new Error(`references.md not found: ${mdPath} (pass null to perScreen if this run has no refs file)`);
  // row key = letters + number (as1, PW12, dribbble3); header and separator rows have no such key
  const rows = fs.readFileSync(mdPath, 'utf8').split(/\r?\n/).filter((l) => /^\|\s*[A-Za-z]{1,12}\d+\s*\|/.test(l)).map((l) => {
    const c = l.split('|').map((x) => x.trim());
    // image column may hold a note like "— (link only)": only real URLs become <img>
    return { key: c[1], screen: c[2], app: c[3], src: c[4], img: imgUrl(c[5]), proof: c[6], take: c[7] };
  });
  const groups = {};
  rows.forEach((r) => { (groups[r.screen.split('/')[0].replace(/\+.*/, '').trim()] ||= []).push(r); });
  const html = Object.entries(groups).map(([g, rs]) => `<div class="refgroup"><h4>${esc(g)}</h4><div class="refrow">${rs.map((r) => `<a class="ref${r.img ? '' : ' lo'}" href="${srcResolver(r.src)}" target="_blank" rel="noopener"><div class="refimg">${r.img ? `<img loading="lazy" src="${r.img}" alt="${esc(r.app + ' ' + r.screen)}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'imgfb',textContent:'image unavailable'}))"/>` : '<div class="imgfb">link only · open the source</div>'}</div><b>${esc(r.app)}</b><small>${esc(r.proof)}</small><small class="take">${esc(r.take)}</small></a>`).join('')}</div></div>`).join('');
  return { rows, html };
}
// direction({cls, name, headFont, idea, swatches:[hex], meta:'html', screens:[phone()…]})
const direction = (d) => `<div class="dir ${d.cls}"><div class="dir-head"><div><h3 style="font-family:'${d.headFont}',system-ui,sans-serif">${d.name}</h3><p class="small">${d.idea}</p></div><div class="sw">${d.swatches.map((c) => `<i style="background:${c}" title="${c}"></i>`).join('')}</div><div class="small">${d.meta}</div></div><div class="phones">${d.screens.join('')}</div></div>`;
// perScreen(screens, designMap, refsMdPath, srcResolver, keywordPlan): the "per-screen base" section.
// screens: [{id, name, ver, items:[[feature, whoHasIt, 'M'|'D:O#'|'S', note]]}]
// designMap: {screenId: [ 'refKey' + fit as ['as1','fit'] | {app, src, img, fit} ]}  (no img = link-only card, e.g. Mobbin)
// keywordPlan (report/keyword_plan.js): [{id, anatomy, pattern, mobbin:[], pinterest:[], dribbble:[]}] → shown above the refs
function perScreen(screens, designMap, refsMdPath, srcResolver = (s) => s, keywordPlan = []) {
  const rows = refsMdPath ? references(refsMdPath).rows : [];
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
  const kwBy = Object.fromEntries((keywordPlan || []).map((k) => [k.id, k]));
  const tag = (t) => (t.startsWith('M') ? '<span class="tg m">must-have</span>' : t.startsWith('D') ? `<span class="tg d">differentiator${t.includes(':') ? ' · ' + t.split(':')[1] : ''}</span>` : '<span class="tg s">skip</span>');
  const card = (d) => {
    const r = Array.isArray(d) ? (byKey[d[0]] ? { app: byKey[d[0]].app, src: srcResolver(byKey[d[0]].src), img: byKey[d[0]].img, fit: d[1] } : null) : d;
    if (!r) return '';
    r.img = imgUrl(r.img);
    const img = r.img ? `<img loading="lazy" src="${r.img}" alt="${esc(r.app)}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'imgfb',textContent:'image unavailable'}))"/>` : '<div class="imgfb">link only · open the source</div>';
    return `<a class="ref${r.img ? '' : ' lo'}" href="${r.src}" target="_blank" rel="noopener"><div class="refimg">${img}</div><b>${esc(r.app)}</b><small class="take">${esc(r.fit)}</small></a>`;
  };
  const kw = (id) => {
    const k = kwBy[id];
    if (!k) return '';
    const q = (a, none) => (a && a.length ? a.map((x) => `<code>${esc(x)}</code>`).join(' ') : `<span class="small">${none}</span>`);
    return `<div class="kw"><b>Anatomy:</b> ${esc(k.anatomy)}<br><b>Pattern searched:</b> ${esc(k.pattern)}<br><b>Mobbin</b> ${q(k.mobbin, '— no matching app')} · <b>Pinterest</b> ${q(k.pinterest, '—')} · <b>Dribbble</b> ${q(k.dribbble, '—')}</div>`;
  };
  return screens.map((s) => `<div class="pscard"><h3>${s.name} <span class="small">· ${s.ver || ''}</span></h3><div class="ps2"><div><p class="lbl">What to add (similar apps + reference APK code)</p><table><tr><th>Feature / element</th><th>Who has it</th><th>Call</th><th>Note</th></tr>${(s.items || []).map(([f, w, t, n]) => `<tr><td>${f}</td><td class="small">${w}</td><td>${tag(t)}</td><td class="small">${n || ''}</td></tr>`).join('')}</table></div><div><p class="lbl">How it looks (design refs, any niche)</p>${kw(s.id)}<div class="refrow">${(designMap[s.id] || []).map(card).join('')}</div></div></div></div>`).join('');
}
const section = (id, title, lead, inner) => `<section id="${id}"><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${inner}</section>`;

// page({title, brand, nav, body, themes, icons, fonts, extraCss})
function page(o) {
  const fonts = o.fonts || ['Space+Grotesk:wght@500;600;700', 'DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700'];
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${esc(o.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"/><link href="https://fonts.googleapis.com/css2?${fonts.map((f) => 'family=' + f).join('&')}&display=swap" rel="stylesheet"/>
<style>${CSS}${(o.themes || []).join('\n')}${o.extraCss || ''}</style></head><body>
${o.icons ? sprite(o.icons) : ''}
<header class="top"><div class="wrap"><b>${esc(o.brand || o.title)}</b>${(o.nav || []).map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</div></header>
<main class="wrap">${o.body}</main></body></html>`;
}

module.exports = { perScreen, imgUrl, icbtn, CSS, esc, loadIcons, sprite, icon, emoji3d, theme, phone, bnav, chips, cover, wave, plan, sheet, modal, tag, V, N, table, mark, featureMatrix, heatmap, opp, appCard, references, direction, section, page };
