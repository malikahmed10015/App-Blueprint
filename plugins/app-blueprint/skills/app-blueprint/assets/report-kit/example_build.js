// Example: the smallest complete report built with the kit. Copy to <App>-blueprint/report/build.js and replace the content.
// Run:  node fetch_icons.js report/icons.json solar:bold,ph:fill   then   node report/build.js
const fs = require('fs'), path = require('path');
// Set KIT to <skill base dir>/scripts/report_kit.js when this file is copied into a run's report/ folder.
const KIT = process.env.APP_BLUEPRINT_KIT || path.join(__dirname, '..', '..', 'scripts', 'report_kit.js');
// In a run, set this to '<App>-blueprint.html'.
const OUT_NAME = 'example-report.html';
if (!fs.existsSync(KIT)) {
  console.error(`Report kit not found at ${KIT}\nSet KIT (line 5) to <skill base dir>/scripts/report_kit.js, or run with APP_BLUEPRINT_KIT=<that path>.`);
  process.exit(1);
}
const kit = require(KIT);
const ICONS = process.argv[2] || path.join(__dirname, 'icons.json');
if (!fs.existsSync(ICONS)) {
  console.error(`icons.json not found at ${ICONS}\nRun first: node <skill>/scripts/fetch_icons.js report/icons.json solar:bold,ph:fill`);
  process.exit(1);
}
const icons = kit.loadIcons(ICONS);
const fams = Object.keys(icons.families);
const A = kit.icon(icons, fams[0]), B = kit.icon(icons, fams[1] || fams[0]);

const themes = [
  kit.theme('dirA', { bg: '#0A0A0F', s1: '#15151D', s2: '#21212C', ink: '#F4F4F8', mut: '#9A9AB0', line: '#2C2C3A', acc: '#7C5CFF', acc2: '#2EC5FF', head: 'Space Grotesk', body: 'DM Sans', frame: '#0F0F16' }),
  kit.theme('dirB', { bg: '#FBF7F2', s1: '#FFFFFF', s2: '#F1EAE1', ink: '#1E1A16', mut: '#7A7066', line: '#E6DDD2', acc: '#E8590C', on: '#fff', r: '99px', head: 'Space Grotesk', body: 'DM Sans', frame: '#F4EEE7', frameInk: '#1E1A16' }),
];
const home = (ic, nav) => kit.phone(`<div class="scr pad-b"><div class="row sp"><h3 class="h">Home</h3>${ic('bell')}</div><div class="search">${ic('search')} Search</div>${kit.chips(['For you', 'New', 'Free'])}<div class="cont">${kit.cover({ n: 'Sample', c1: '#7C5CFF', c2: '#2EC5FF' }, 56)}<div><b>Continue</b><small class="muted">Draft · 2 min ago</small></div>${ic('play', 'play')}</div></div>${kit.bnav(ic, [['home', 'Home'], ['search', 'Discover'], ['library', 'Library'], ['user', 'Me']], 'home')}`, nav, 'Example screen');
const paywall = (ic) => kit.phone(`<div class="scr center">${kit.emoji3d(icons, 'party')}<h3 class="h">Saved!</h3>${kit.plan('Yearly', '$29.99', '7 days free', true)}${kit.plan('Lifetime', '$59.99')}<button class="btn primary full">Try free</button></div>`, 'Paywall after value');

const body = [
  kit.section('verdict', 'Verdict', 'One headline sentence + 3 bullets.', '<div class="kpis"><div><small>Top opportunity</small><b>O1</b></div><div><small>Angle</small><b>…</b></div><div><small>Direction</small><b>A</b></div></div>'),
  kit.section('across', 'Across the apps', '', kit.featureMatrix([['Feature X', 'y', 'x', 'p:pro', 'y']], ['App 1', 'App 2', 'App 3', 'Ours']) + kit.heatmap([['Ads', [3, '50%'], [1, '5%'], [0, '—']]], ['App 1', 'App 2', 'App 3'])),
  kit.section('opps', 'Opportunities', '', kit.opp('O1', 'Title', 'Detail with evidence.')),
  // Per-screen base: in a run, screens come from report/screens_data.js, refs from report/design_refs.js,
  // keywords from report/keyword_plan.js (anatomy → pattern → 2–3 keywords per site).
  kit.section('perscreen', 'Per-screen base', 'What to add + how it looks.', kit.perScreen(
    [{ id: 'settings', name: 'Settings', ver: 'A + B', items: [['Storage clean-up', 'App 1', 'M', ''], ['Latency test', 'App 2', 'D:O1', 'fixes lag reviews'], ['Social login', '—', 'S', 'not needed offline']] }],
    { settings: [{ app: 'Example (Dribbble)', src: 'https://dribbble.com/', img: '', fit: 'Storage ring + clean-up list' }] },
    null, undefined,
    [{ id: 'settings', anatomy: 'Latency test, storage clean-up, toggles', pattern: 'storage management settings', mobbin: ['Spotify storage'], pinterest: ['storage usage settings ui'], dribbble: ['storage-management'] }])),
  kit.section('dirs', 'Directions', '', kit.direction({ cls: 'dirA', name: 'A · Dark', headFont: 'Space Grotesk', idea: 'Reference-match.', swatches: ['#0A0A0F', '#7C5CFF'], meta: `Icons: ${fams[0]}`, screens: [home(A, 'A1 · Home'), paywall(A)] })
    + kit.direction({ cls: 'dirB', name: 'B · Light', headFont: 'Space Grotesk', idea: 'Own UI.', swatches: ['#FBF7F2', '#E8590C'], meta: `Icons: ${fams[1] || fams[0]}`, screens: [home(B, 'B1 · Home'), paywall(B)] })),
].join('');
const html = kit.page({ title: 'Example — App Blueprint', brand: 'Example blueprint', nav: [['verdict', 'Verdict'], ['across', 'Across'], ['opps', 'Opportunities'], ['perscreen', 'Per screen'], ['dirs', 'Directions']], body, themes, icons });
fs.writeFileSync(path.join(process.argv[3] || __dirname, OUT_NAME), html);
console.log(OUT_NAME, (html.length / 1024).toFixed(0) + ' KB');
