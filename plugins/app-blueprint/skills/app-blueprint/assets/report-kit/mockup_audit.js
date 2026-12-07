// mockup_audit.js — the ui-ux-pro-max pre-delivery checklist, measured on every .phone mockup in a built report.
// Run it in the report page (browser javascript tool): paste the file, or fetch it and eval it. Returns counts + examples.
// Checks: text contrast (4.5 / 3 large), text < 12dp, touch targets < 48dp (counts ::after hit areas), < 8dp gaps between
// targets (segmented controls excepted), icon contrast < 3, divider ratios, font sizes and spacing off the 4dp grid.
// Disabled elements (.is-disabled, aria-disabled) are skipped, as WCAG allows. 1dp = phone inner width / 360.
(() => {
  const parse = (c) => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => { // composite background colours up the tree; gradients use their first colour
    const layers = []; let e = el;
    while (e && e.nodeType === 1) { const cs = getComputedStyle(e); let c = parse(cs.backgroundColor); if ((!c || c.a === 0) && cs.backgroundImage.includes('gradient')) { const g = cs.backgroundImage.match(/rgba?\([^)]+\)/); c = g && parse(g[0]); } if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } if (e.classList.contains('phone')) break; e = e.parentElement; }
    let out = { r: 0, g: 0, b: 0, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) out = blend(layers[i], out); return out;
  };
  const phones = [...document.querySelectorAll('.phone')];
  const scale = 360 / phones[0].clientWidth; // inner width = 360dp → px to dp
  const out = { phones: phones.length, dpPerPx: +scale.toFixed(2), textFail: [], smallText: [], targets: [], gaps: [], iconFail: [], dividers: new Set(), fontSizes: new Set(), spacing: new Set() };
  const TAP = '.icbtn,button,.btn,.chip,.pad,.bnav>div,.tb-btn,.tabs>span,.modebar>span,.seg>span,.scenes>span,.grpbar>span,.plan,.rec-row,.share>span,.lesson,.search,.field,.mini,.cont,.rc,.tile';
  phones.forEach((p) => {
    const cap = p.closest('figure')?.querySelector('figcaption b')?.textContent || '?';
    const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const t = n.textContent.trim(); if (!t || t === '▂▄▆ ■' || t === '9:41') continue;
      const el = n.parentElement; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0 || el.closest('.is-disabled,[aria-disabled="true"],.cover:not(:has(.cl))')) continue;
      const fg = parse(cs.color); const bg = bgOf(el); const r = ratio(blend(fg, bg), bg);
      const sizeDp = parseFloat(cs.fontSize) * scale; out.fontSizes.add(Math.round(sizeDp));
      const large = sizeDp >= 18 || (sizeDp >= 14 && +cs.fontWeight >= 700);
      if (r < (large ? 3 : 4.5)) out.textFail.push(`${cap} · "${t.slice(0, 24)}" ${r.toFixed(2)} (${Math.round(sizeDp)}dp)`);
      if (sizeDp < 12) out.smallText.push(`${cap} · "${t.slice(0, 20)}" ${sizeDp.toFixed(1)}dp`);
    }
    const taps = [...p.querySelectorAll(TAP)].filter((e) => e.getBoundingClientRect().width);
    const hit = (e) => { const a = getComputedStyle(e, '::after'); if (!a.content || a.content === 'none' || a.position !== 'absolute') return [0, 0]; const v = (x) => Math.max(0, -parseFloat(x) || 0); return [v(a.left) + v(a.right), v(a.top) + v(a.bottom)]; };
    taps.forEach((e) => { if (e.closest('.is-disabled')) return; const r = e.getBoundingClientRect(); const [hx, hy] = hit(e); const h = (r.height + hy) * scale, wd = (r.width + hx) * scale; if (h < 47.5 || wd < 47.5) out.targets.push(`${cap} · ${String(e.className).split(' ')[0] || e.tagName} ${Math.round(wd)}×${Math.round(h)}dp`); });
    // gaps between sibling targets
    taps.forEach((e) => { if (e.parentElement.matches('.tabs,.seg,.modebar,.bnav')) return; /* one segmented control: segments touch by design, each segment is checked for 48dp */ const s = e.nextElementSibling; if (s && s.matches(TAP)) { const a = e.getBoundingClientRect(), b = s.getBoundingClientRect(); const gap = Math.max(b.left - a.right, b.top - a.bottom) * scale; if (gap >= 0 && gap < 7.5 && Math.abs(a.top - b.top) < 4) out.gaps.push(`${cap} · ${String(e.className).split(' ')[0]} gap ${gap.toFixed(1)}dp`); } });
    p.querySelectorAll('svg.i').forEach((s) => { const cs = getComputedStyle(s); const fg = parse(cs.color); if (!fg) return; const bg = bgOf(s.parentElement); const r = ratio(blend(fg, bg), bg); if (r < 3) out.iconFail.push(`${cap} · ${s.querySelector('use')?.getAttribute('href')} ${r.toFixed(2)}`); });
    p.querySelectorAll('*').forEach((e) => { const cs = getComputedStyle(e); ['paddingTop', 'paddingLeft', 'gap', 'marginTop'].forEach((k) => { const v = parseFloat(cs[k]); if (v > 0) { const dp = Math.round(v * scale); out.spacing.add(dp); if (dp > 2 && dp % 4 !== 0 && !(k === "marginTop" && dp > 48)) (out.offGrid ||= []).push(`${cap} · ${String(e.className).split(' ')[0] || e.tagName} ${k} ${dp}dp`); } }); if (parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0) { const bc = parse(cs.borderTopWidth !== '0px' ? cs.borderTopColor : cs.borderBottomColor); if (bc) { const bg = bgOf(e); out.dividers.add(ratio(blend(bc, bg), bg).toFixed(2)); } } });
  });
  const uniq = (a) => [...new Set(a.map((x) => x.replace(/^[^·]*· /, '')))];
  return {
    phones: out.phones, dpPerPx: out.dpPerPx,
    textFail: out.textFail.length, textFailEx: out.textFail.slice(0, 12),
    smallText: out.smallText.length, smallTextEx: uniq(out.smallText).slice(0, 10),
    targets: out.targets.length, targetKinds: uniq(out.targets.map((t) => t.replace(/ \d+×\d+dp$/, ''))).slice(0, 25),
    gaps: out.gaps.length, gapEx: uniq(out.gaps).slice(0, 8),
    iconFail: out.iconFail.length, iconEx: uniq(out.iconFail).slice(0, 8),
    dividerRatios: [...out.dividers].map(Number).sort((a, b) => a - b).slice(0, 12),
    offGrid: out.offGrid ? [...new Set((out.offGrid).map((x) => x.replace(/^[^·]*· [^·]*· /, '')))].slice(0, 30) : [], fontSizesDp: [...out.fontSizes].sort((a, b) => a - b), spacingDp: [...out.spacing].sort((a, b) => a - b),
  };
})();
