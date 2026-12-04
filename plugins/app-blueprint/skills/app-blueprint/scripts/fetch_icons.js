#!/usr/bin/env node
// fetch_icons.js — real icon SVGs for mockups from the Iconify API (no key) + Fluent Emoji 3D PNG URLs.
// Usage: node fetch_icons.js <out icons.json> <family[:style]>[,<family[:style]>…] [extraKey=name1|name2,…]
//   families: lucide | hugeicons | solar | ph | material-symbols   (one main family per UI direction)
//   style:    solar:linear|bold|bold-duotone|broken|line-duotone · ph:fill|bold|duotone|light (none = regular)
//             material-symbols:rounded|sharp (outline variants tried too) · lucide/hugeicons: no style
//   e.g. node fetch_icons.js report/icons.json solar:bold,ph:fill
// Only 2 requests per family (collection list + one bulk JSON), so no rate limits. Names are matched locally.
const fs = require('fs');
const [out, famArg = 'lucide', extraArg = ''] = process.argv.slice(2);
if (!out) { console.error('Usage: node fetch_icons.js <out.json> <family[:style],…> [key=name1|name2,…]'); process.exit(1); }
const FAMILIES = ['lucide', 'hugeicons', 'solar', 'ph', 'material-symbols'];
const unknown = famArg.split(',').map((s) => s.split(':')[0].trim()).filter((f) => !FAMILIES.includes(f));
if (unknown.length) { console.error(`Unknown icon family: ${unknown.join(', ')}. Use one of: ${FAMILIES.join(', ')} (e.g. solar:bold,ph:fill).`); process.exit(1); }

// logical key → candidate base names in priority order (covers the five families)
const KEYS = {
  home: ['home', 'house'], search: ['magnifer', 'magnifying-glass', 'search'], settings: ['settings', 'gear-six', 'gear', 'setting'],
  user: ['user', 'user-circle', 'person'], bell: ['bell', 'notification', 'notifications'], menu: ['hamburger-menu', 'list', 'menu'],
  more: ['menu-dots', 'dots-three-vertical', 'more-vert', 'ellipsis-vertical', 'more-vertical'], back: ['alt-arrow-left', 'caret-left', 'arrow-left', 'chevron-left', 'arrow-back'],
  close: ['close-circle', 'x', 'close', 'cancel'], plus: ['add-circle', 'plus-circle', 'plus', 'add'], check: ['check-circle', 'checkmark-circle', 'check'],
  edit: ['pen', 'pencil-simple', 'pencil', 'edit'], trash: ['trash-bin-trash', 'trash', 'delete'], filter: ['filter', 'funnel', 'tune'],
  play: ['play', 'play-circle', 'play-arrow'], pause: ['pause', 'pause-circle'], rec: ['record', 'record-circle', 'circle-dot', 'radio-button-checked', 'fiber-manual-record'],
  mic: ['microphone', 'mic'], music: ['music-note', 'musical-note', 'music'], wave: ['soundwave', 'waveform', 'audio-lines', 'graphic-eq', 'audio-wave'],
  headphones: ['headphones-round', 'headphones', 'headset'], video: ['videocamera-record', 'video-camera', 'video', 'videocam'], camera: ['camera'],
  image: ['gallery', 'image', 'photo'], file: ['file', 'document'], download: ['download-minimalistic', 'download-simple', 'download'],
  upload: ['upload-minimalistic', 'upload-simple', 'upload'], share: ['share', 'share-network'], star: ['star'], heart: ['heart', 'favorite'],
  fire: ['fire', 'flame', 'local-fire-department'], bolt: ['bolt', 'lightning', 'zap', 'flash'], crown: ['crown-minimalistic', 'crown-simple', 'crown'],
  lock: ['lock-keyhole-minimalistic', 'lock-simple', 'lock'], gift: ['gift', 'redeem', 'card-giftcard'], sparkle: ['stars', 'sparkle', 'sparkles', 'auto-awesome'],
  calendar: ['calendar', 'calendar-month'], clock: ['clock-circle', 'clock', 'schedule'], capture: ['history', 'clock-counter-clockwise', 'restore'],
  undo: ['undo-left', 'arrow-counter-clockwise', 'undo'], redo: ['undo-right', 'arrow-clockwise', 'redo'], layers: ['layers', 'stack'],
  library: ['music-library-2', 'music-library', 'vinyl-record', 'library-music', 'library'], learn: ['square-academic-cap', 'graduation-cap', 'school'],
  chart: ['chart', 'chart-bar', 'bar-chart'], wallet: ['wallet'], chat: ['chat-round', 'chat-circle', 'chat', 'message'], eye: ['eye', 'visibility'],
  link: ['link'], location: ['map-point', 'map-pin', 'location', 'location-on'], metronome: ['metronome', 'stopwatch', 'timer'],
  fx: ['magic-stick-3', 'magic-stick', 'magic-wand', 'sparkle', 'auto-fix'], studio: ['tuning-square-2', 'tuning', 'faders', 'sliders', 'tune'],
  shield: ['shield-check', 'verified-user', 'shield'], palette: ['palette'], text: ['text', 'text-t', 'title', 'type'],
};
extraArg.split(',').filter(Boolean).forEach((kv) => { const [k, v] = kv.split('='); KEYS[k] = (v || k).split('|'); });

const FLUENT3D = {
  trophy: 'Trophy/3D/trophy_3d.png', party: 'Party%20popper/3D/party_popper_3d.png', star: 'Glowing%20star/3D/glowing_star_3d.png',
  fire: 'Fire/3D/fire_3d.png', gift: 'Wrapped%20gift/3D/wrapped_gift_3d.png', heart: 'Red%20heart/3D/red_heart_3d.png',
  rocket: 'Rocket/3D/rocket_3d.png', crown: 'Crown/3D/crown_3d.png', sparkles: 'Sparkles/3D/sparkles_3d.png',
  headphone: 'Headphone/3D/headphone_3d.png', notes: 'Musical%20notes/3D/musical_notes_3d.png', mic: 'Microphone/3D/microphone_3d.png',
  drum: 'Drum/3D/drum_3d.png', camera: 'Camera/3D/camera_3d.png', calendar: 'Calendar/3D/calendar_3d.png', envelope: 'Envelope/3D/envelope_3d.png',
  money: 'Money%20bag/3D/money_bag_3d.png', chart: 'Chart%20increasing/3D/chart_increasing_3d.png', lock: 'Locked/3D/locked_3d.png', bell: 'Bell/3D/bell_3d.png',
};

function match(set, names, bases, fam, style) {
  // pass 1: exact names (with the family's style suffix) for every candidate; pass 2: loose prefix match
  for (const s of bases) {
    const tries = fam === 'material-symbols' ? [`${s}-${style || 'rounded'}`, `${s}-outline-${style || 'rounded'}`, s, `${s}-outline`]
      : fam === 'ph' ? (style ? [`${s}-${style}`] : [s])
      : fam === 'solar' ? [`${s}-${style || 'linear'}`, `${s}-2-${style || 'linear'}`, `${s}-minimalistic-${style || 'linear'}`, `${s}-round-${style || 'linear'}`, `${s}-square-${style || 'linear'}`]
      : fam === 'hugeicons' ? [s, `${s}-01`, `${s}-02`, `${s}-03`] : [s, `${s}-2`];
    for (const t of tries) if (set.has(t)) return t;
  }
  const sfx = fam === 'solar' ? `-${style || 'linear'}` : fam === 'ph' && style ? `-${style}` : '';
  for (const s of bases) {
    const loose = names.filter((n) => n.startsWith(s + '-') && (!sfx || n.endsWith(sfx))).sort((a, b) => a.length - b.length)[0];
    if (loose) return loose;
  }
  return null;
}

// Local cache in ~/.cache/app-blueprint/icons (outside the skill, so plugin updates keep it): collection name lists + icon bodies → repeat runs need few or no requests.
const path = require('path');
const CACHE = process.env.APP_BLUEPRINT_CACHE || path.join(require('os').homedir(), '.cache', 'app-blueprint', 'icons'); // outside the skill/plugin folder (plugin updates replace it)
fs.mkdirSync(CACHE, { recursive: true });
const readCache = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8')); } catch { return d; } };
const writeCache = (f, v) => fs.writeFileSync(path.join(CACHE, f), JSON.stringify(v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HOSTS = ['https://api.iconify.design', 'https://api.simplesvg.com', 'https://api.unisvg.com'];
async function getJson(pathAndQuery) { // retries 429 with short capped backoff (max ~1.5 min total), then the official mirrors
  for (let attempt = 0; attempt < 4; attempt++) {
    for (const h of HOSTS) {
      try {
        const r = await fetch(h + pathAndQuery, { signal: AbortSignal.timeout(15000) });
        if (r.status === 429) { await sleep(Math.min(+r.headers.get('retry-after') || 5, 15) * 1000); continue; }
        const t = await r.text();
        if (r.ok && /^\s*[{[]/.test(t)) return JSON.parse(t);
      } catch { /* next host */ }
    }
    await sleep(2000 * (attempt + 1));
  }
  throw new Error(`Iconify unavailable for ${pathAndQuery.slice(0, 60)} (rate-limited?) — retry in a few minutes`);
}

(async () => {
  const res = { families: {}, fluent3d: {}, resolved: {}, missing: [] };
  for (const spec of famArg.split(',').map((s) => s.trim()).filter(Boolean)) {
    const [fam, style] = spec.split(':');
    res.families[fam] = {}; res.resolved[fam] = {};
    try {
      let names = readCache(`${fam}.names.json`, null);
      let fullSet = null; // whole icon set from jsDelivr (@iconify-json/<prefix>): no rate limit, one download per family
      if (!names) {
        try {
          const r = await fetch(`https://cdn.jsdelivr.net/npm/@iconify-json/${fam}/icons.json`, { signal: AbortSignal.timeout(60000) });
          if (r.ok) { fullSet = await r.json(); names = [...Object.keys(fullSet.icons || {}), ...Object.keys(fullSet.aliases || {})]; }
        } catch { /* fall back to the API */ }
        if (!names) {
          const col = await getJson(`/collection?prefix=${fam}`);
          names = [...(col.uncategorized || []), ...Object.values(col.categories || {}).flat(), ...(col.hidden || []), ...Object.keys(col.aliases || {})];
        }
        writeCache(`${fam}.names.json`, names);
      }
      const set = new Set(names);
      const want = {};
      for (const [k, bases] of Object.entries(KEYS)) { const n = match(set, names, bases, fam, style); if (n) want[k] = n; else res.missing.push(`${fam}:${k}`); }
      const bodies = readCache(`${fam}.bodies.json`, {}); // name → {body,width,height}
      let list = [...new Set(Object.values(want))].filter((n) => !bodies[n]);
      if (fullSet && list.length) { // take bodies straight from the downloaded set
        const W = fullSet.width || 24, H = fullSet.height || 24;
        for (const n of list) {
          const ic = fullSet.icons?.[n] || fullSet.icons?.[fullSet.aliases?.[n]?.parent];
          if (ic) bodies[n] = { body: ic.body, width: ic.width || W, height: ic.height || H };
        }
        list = list.filter((n) => !bodies[n]);
      }
      for (let i = 0; i < list.length; i += 20) { // chunked: long names can make one bulk URL too long
        const part = await getJson(`/${fam}.json?icons=${list.slice(i, i + 20).join(',')}`);
        const W = part.width || 24, H = part.height || 24;
        for (const n of list.slice(i, i + 20)) {
          const ic = part.icons?.[n] || part.icons?.[part.aliases?.[n]?.parent];
          if (ic) bodies[n] = { body: ic.body, width: ic.width || W, height: ic.height || H };
        }
      }
      writeCache(`${fam}.bodies.json`, bodies);
      for (const [k, n] of Object.entries(want)) {
        const ic = bodies[n];
        if (!ic) { res.missing.push(`${fam}:${k}`); continue; }
        res.families[fam][k] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ic.width} ${ic.height}">${ic.body}</svg>`;
        res.resolved[fam][k] = n;
      }
    } catch (e) { res.missing.push(`${fam}: ${e.message}`); }
  }
  const fluentCache = readCache('fluent3d.json', {}); // verified URLs, checked once in parallel
  await Promise.all(Object.entries(FLUENT3D).map(async ([k, p]) => {
    const url = `https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/${p}`;
    if (fluentCache[k] === url) { res.fluent3d[k] = url; return; }
    try { if ((await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) })).ok) { res.fluent3d[k] = url; fluentCache[k] = url; } else res.missing.push('fluent3d:' + k); } catch { res.missing.push('fluent3d:' + k); }
  }));
  writeCache('fluent3d.json', fluentCache);
  fs.writeFileSync(out, JSON.stringify(res));
  for (const f of Object.keys(res.families)) console.log(`${f}: ${Object.keys(res.families[f]).length}/${Object.keys(KEYS).length}`);
  console.log(`fluent3d: ${Object.keys(res.fluent3d).length}/${Object.keys(FLUENT3D).length}`, res.missing.length ? '· missing: ' + res.missing.join(', ') : '');
})();
