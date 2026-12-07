#!/usr/bin/env node
'use strict';
/*
 * apk_scan.js — dependency-free APK / XAPK / APKS / APKM scanner (Node 16+). No Java needed.
 * Usage: node apk_scan.js <file.apk|.xapk|.apks|.apkm|extracted-or-jadx-folder> [outDir]
 * Writes to outDir: scan.md, strings.txt, urls.txt, packages.txt, layouts.txt, asset-schemas.md, content-files.txt
 * For research only: it reads files, never executes anything from the APK.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const input = process.argv[2];
if (!input) { console.error('Usage: node apk_scan.js <apk|xapk|apks|apkm|folder> [outDir]'); process.exit(1); }
const inputAbs = path.resolve(input);
if (!fs.existsSync(inputAbs)) { console.error(`Not found: ${inputAbs}\nCheck the path to the APK/XAPK file or the unpacked folder.`); process.exit(1); }
const outDir = path.resolve(process.argv[3] || path.join(path.dirname(inputAbs), 'scan'));
fs.mkdirSync(outDir, { recursive: true });
const notes = [];
const safe = (label, fn, fallback) => { try { return fn(); } catch (e) { notes.push(`${label}: ${e.message}`); return fallback; } };

// ───────────────────────── ZIP reader ─────────────────────────
function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip (no end-of-central-directory)');
  let count = buf.readUInt16LE(eocd + 10);
  let cdOff = buf.readUInt32LE(eocd + 16);
  if (cdOff === 0xffffffff || count === 0xffff) { // zip64
    const loc = eocd - 20;
    if (loc >= 0 && buf.readUInt32LE(loc) === 0x07064b50) {
      const z64 = Number(buf.readBigUInt64LE(loc + 8));
      count = Number(buf.readBigUInt64LE(z64 + 32));
      cdOff = Number(buf.readBigUInt64LE(z64 + 48));
    }
  }
  const entries = new Map();
  let p = cdOff;
  for (let i = 0; i < count && p + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10);
    let csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    let loff = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    if (csize === 0xffffffff || usize === 0xffffffff || loff === 0xffffffff) {
      let x = p + 46 + nlen; const xe = x + xlen;
      while (x + 4 <= xe) {
        const id = buf.readUInt16LE(x), sz = buf.readUInt16LE(x + 2);
        if (id === 1) {
          let q = x + 4;
          if (usize === 0xffffffff) { usize = Number(buf.readBigUInt64LE(q)); q += 8; }
          if (csize === 0xffffffff) { csize = Number(buf.readBigUInt64LE(q)); q += 8; }
          if (loff === 0xffffffff) { loff = Number(buf.readBigUInt64LE(q)); q += 8; }
        }
        x += 4 + sz;
      }
    }
    p += 46 + nlen + xlen + clen;
    if (!name.endsWith('/')) entries.set(name, { name, method, csize, size: usize, loff });
  }
  const get = (name) => {
    const e = entries.get(name); if (!e) return null;
    const lo = e.loff;
    if (lo + 30 > buf.length || buf.readUInt32LE(lo) !== 0x04034b50) return null;
    const start = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28);
    const raw = buf.subarray(start, start + e.csize);
    try { return e.method === 0 ? raw : e.method === 8 ? zlib.inflateRawSync(raw) : null; } catch { return null; }
  };
  return { entries, get };
}

function readFolder(root) {
  const entries = new Map();
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, f.name);
      if (f.isDirectory()) walk(full);
      else if (f.isFile()) {
        const rel = path.relative(root, full).split(path.sep).join('/');
        entries.set(rel, { name: rel, size: fs.statSync(full).size, full });
      }
    }
  };
  walk(root);
  return { entries, get: (n) => { const e = entries.get(n); return e ? fs.readFileSync(e.full) : null; } };
}

// Merge a base archive with split archives: lookups hit base first.
function mergeArchives(list) {
  const entries = new Map();
  for (const a of list) for (const [k, v] of a.entries) if (!entries.has(k)) entries.set(k, { ...v, src: a });
  return { entries, get: (n) => { const e = entries.get(n); return e ? e.src.get(n) : null; } };
}

// ───────────────────────── Load input ─────────────────────────
let archive, jadxSourcesDir = null, containerInfo = '';
const stat = fs.statSync(inputAbs);
if (stat.isDirectory()) {
  let root = inputAbs;
  if (fs.existsSync(path.join(inputAbs, 'resources')) && fs.existsSync(path.join(inputAbs, 'sources'))) {
    root = path.join(inputAbs, 'resources');
    jadxSourcesDir = path.join(inputAbs, 'sources');
    containerInfo = 'jadx output folder';
  } else containerInfo = 'extracted folder';
  archive = readFolder(root);
} else {
  const buf = fs.readFileSync(inputAbs);
  let outer;
  try { outer = readZip(buf); } catch (e) {
    console.error(`Not an APK/XAPK/APKS archive: ${inputAbs} (${(buf.length / 1024).toFixed(0)} KB, ${e.message}).\nThe file may be an incomplete download or a web page saved with an .apk name. Ask for the real file.`);
    try { if (!fs.readdirSync(outDir).length) fs.rmdirSync(outDir); } catch {}
    process.exit(1);
  }
  const innerApks = [...outer.entries.keys()].filter((n) => n.toLowerCase().endsWith('.apk'));
  if (!outer.entries.has('AndroidManifest.xml') && innerApks.length) {
    // bundle: base.apk first, then splits
    innerApks.sort((a, b) => {
      const score = (n) => (/(^|\/)base\.apk$/i.test(n) ? 0 : /config\./i.test(n) ? 2 : 1);
      return score(a) - score(b) || outer.entries.get(b).size - outer.entries.get(a).size;
    });
    const zips = [];
    for (const n of innerApks) { const b = outer.get(n); if (b) safe(`open ${n}`, () => zips.push(readZip(b))); }
    archive = mergeArchives(zips);
    containerInfo = `bundle with ${innerApks.length} APKs: ${innerApks.map((n) => path.basename(n)).join(', ')}`;
  } else {
    archive = outer;
    containerInfo = 'single APK';
  }
}
const names = [...archive.entries.keys()];
const sizeOf = (n) => (archive.entries.get(n) || {}).size || 0;

// ───────────────────────── Binary XML (AXML) ─────────────────────────
function parseStringPool(buf, off) {
  const hsize = buf.readUInt16LE(off + 2);
  const n = buf.readUInt32LE(off + 8), flags = buf.readUInt32LE(off + 16), strStart = buf.readUInt32LE(off + 20);
  const utf8 = (flags & 0x100) !== 0;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    try {
      let p = off + strStart + buf.readUInt32LE(off + hsize + i * 4);
      if (utf8) {
        if (buf[p++] & 0x80) p++;
        let b = buf[p++]; if (b & 0x80) b = ((b & 0x7f) << 8) | buf[p++];
        out[i] = buf.toString('utf8', p, p + b);
      } else {
        let l = buf.readUInt16LE(p); p += 2;
        if (l & 0x8000) { l = ((l & 0x7fff) << 16) | buf.readUInt16LE(p); p += 2; }
        out[i] = buf.toString('utf16le', p, p + l * 2);
      }
    } catch { out[i] = ''; }
  }
  return out;
}

const RES_ATTR = {
  0x01010000: 'theme', 0x01010001: 'label', 0x01010002: 'icon', 0x01010003: 'name', 0x01010010: 'exported',
  0x01010018: 'authorities', 0x0101001e: 'screenOrientation', 0x01010024: 'value', 0x01010025: 'resource',
  0x01010026: 'mimeType', 0x01010027: 'scheme', 0x01010028: 'host', 0x01010029: 'port', 0x0101002a: 'path',
  0x0101002b: 'pathPrefix', 0x0101002c: 'pathPattern', 0x0101020c: 'minSdkVersion', 0x0101021b: 'versionCode',
  0x0101021c: 'versionName', 0x01010202: 'targetActivity', 0x01010270: 'targetSdkVersion',
};

function parseAXML(buf) {
  let strings = []; const resIds = []; const els = []; const stack = [];
  let p = buf.readUInt16LE(2);
  while (p + 8 <= buf.length) {
    const type = buf.readUInt16LE(p), size = buf.readUInt32LE(p + 4);
    if (size < 8) break;
    if (type === 0x0001) strings = parseStringPool(buf, p);
    else if (type === 0x0180) { for (let q = p + 8; q < p + size; q += 4) resIds.push(buf.readUInt32LE(q)); }
    else if (type === 0x0102) {
      const tag = strings[buf.readUInt32LE(p + 20)] || '?';
      const aStart = buf.readUInt16LE(p + 24), aSize = buf.readUInt16LE(p + 26), aCount = buf.readUInt16LE(p + 28);
      const attrs = {};
      for (let i = 0; i < aCount; i++) {
        const a = p + 16 + aStart + i * aSize;
        const ni = buf.readUInt32LE(a + 4);
        const an = RES_ATTR[resIds[ni]] || strings[ni] || `attr${ni}`;
        const raw = buf.readUInt32LE(a + 8), dt = buf.readUInt8(a + 15), data = buf.readUInt32LE(a + 16);
        let v;
        if (raw !== 0xffffffff) v = strings[raw];
        else if (dt === 0x03) v = strings[data];
        else if (dt === 0x12) v = data !== 0;
        else if (dt === 0x10) v = data | 0;
        else if (dt === 0x11) v = '0x' + data.toString(16);
        else if (dt === 0x01) v = '@0x' + data.toString(16);
        else v = data;
        attrs[an] = v;
      }
      const el = { tag, attrs, parent: stack[stack.length - 1] || null, children: [] };
      if (el.parent) el.parent.children.push(el);
      els.push(el); stack.push(el);
    } else if (type === 0x0103) stack.pop();
    p += size;
  }
  return els;
}

function parseTextXML(text) {
  const els = []; const stack = [];
  const re = /<(\/?)([\w.:-]+)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
  let m;
  while ((m = re.exec(text))) {
    if (m[1]) { stack.pop(); continue; }
    const attrs = {};
    m[3].replace(/([\w.:-]+)\s*=\s*"([^"]*)"/g, (_, k, v) => { attrs[k.replace(/^android:/, '')] = v; });
    const el = { tag: m[2], attrs, parent: stack[stack.length - 1] || null, children: [] };
    if (el.parent) el.parent.children.push(el);
    els.push(el);
    if (!m[4]) stack.push(el);
  }
  return els;
}

// ───────────────────────── Library signatures ─────────────────────────
const LIBS = [
  // [package prefix (slash form), name, category]
  ['com/moloco', 'Moloco', 'Ads'], ['io/bidmachine', 'BidMachine', 'Ads'], ['com/explorestack', 'BidMachine/Appodeal', 'Ads'],
  ['com/fyber', 'DT Exchange (Fyber)', 'Ads'], ['sg/bigo', 'Bigo Ads', 'Ads'], ['com/smaato', 'Smaato', 'Ads'],
  ['net/pubnative', 'Verve (PubNative)', 'Ads'], ['com/amazon/device/ads', 'Amazon APS', 'Ads'], ['com/amazon/aps', 'Amazon APS', 'Ads'],
  ['com/adsurge', 'Adsurge', 'Ads'], ['com/unity3d/ironsourceads', 'ironSource (Unity LevelPlay)', 'Ads'], ['com/safedk', 'SafeDK (AppLovin)', 'Ads'], ['com/startapp', 'Start.io', 'Ads'], ['com/digitalturbine', 'Digital Turbine', 'Ads'],
  ['com/tapjoy', 'Tapjoy', 'Ads'], ['com/ogury', 'Ogury', 'Ads'], ['com/hyprmx', 'HyprMX', 'Ads'], ['com/iab/omid', 'IAB OM SDK', 'Ads'],
  ['zendesk', 'Zendesk', 'Backend & analytics'], ['com/braze', 'Braze', 'Backend & analytics'], ['com/appodeal', 'Appodeal', 'Ads'],
  ['com/unity3d/player', 'Unity player', 'UI'], ['com/onevcat/uniwebview', 'UniWebView (Unity)', 'UI'],
  ['com/google/androidbrowserhelper', 'Trusted Web Activity helper', 'UI'], ['org/puredata', 'libpd (Pure Data)', 'Images & media'],
  ['com/google/oboe', 'Oboe audio', 'Images & media'], ['com/lofelt', 'Lofelt haptics', 'Images & media'],
  ['com/google/android/gms/ads', 'Google AdMob', 'Ads'], ['com/applovin', 'AppLovin MAX', 'Ads'],
  ['com/facebook/ads', 'Meta Audience Network', 'Ads'], ['com/unity3d/ads', 'Unity Ads', 'Ads'],
  ['com/unity3d/services', 'Unity Ads', 'Ads'], ['com/ironsource', 'ironSource / LevelPlay', 'Ads'],
  ['com/vungle', 'Liftoff (Vungle)', 'Ads'], ['com/bytedance/sdk/openadsdk', 'Pangle', 'Ads'],
  ['com/mbridge', 'Mintegral', 'Ads'], ['com/inmobi', 'InMobi', 'Ads'], ['com/chartboost', 'Chartboost', 'Ads'],
  ['com/google/ads/mediation', 'AdMob mediation adapters', 'Ads'], ['com/yandex/mobile/ads', 'Yandex Ads', 'Ads'],
  ['com/google/android/ump', 'Google UMP consent', 'Ads'],
  ['com/android/billingclient', 'Google Play Billing', 'Billing'], ['com/revenuecat/purchases', 'RevenueCat', 'Billing'],
  ['com/adapty', 'Adapty', 'Billing'], ['com/qonversion', 'Qonversion', 'Billing'], ['com/superwall', 'Superwall', 'Billing'],
  ['com/apphud', 'Apphud', 'Billing'], ['io/purchasely', 'Purchasely', 'Billing'],
  ['com/google/firebase/analytics', 'Firebase Analytics', 'Backend & analytics'],
  ['com/google/firebase/crashlytics', 'Firebase Crashlytics', 'Backend & analytics'],
  ['com/google/firebase/remoteconfig', 'Firebase Remote Config', 'Backend & analytics'],
  ['com/google/firebase/firestore', 'Cloud Firestore', 'Backend & analytics'],
  ['com/google/firebase/database', 'Firebase Realtime DB', 'Backend & analytics'],
  ['com/google/firebase/storage', 'Firebase Storage', 'Backend & analytics'],
  ['com/google/firebase/auth', 'Firebase Auth', 'Backend & analytics'],
  ['com/google/firebase/messaging', 'Firebase Cloud Messaging', 'Backend & analytics'],
  ['com/google/firebase/dynamiclinks', 'Firebase Dynamic Links', 'Backend & analytics'],
  ['com/google/firebase/perf', 'Firebase Performance', 'Backend & analytics'],
  ['com/appsflyer', 'AppsFlyer', 'Backend & analytics'], ['com/adjust/sdk', 'Adjust', 'Backend & analytics'],
  ['io/branch', 'Branch (deep links)', 'Backend & analytics'], ['com/onesignal', 'OneSignal', 'Backend & analytics'],
  ['com/amplitude', 'Amplitude', 'Backend & analytics'], ['com/mixpanel', 'Mixpanel', 'Backend & analytics'],
  ['io/sentry', 'Sentry', 'Backend & analytics'], ['com/facebook/appevents', 'Facebook SDK (events)', 'Backend & analytics'],
  ['io/supabase', 'Supabase', 'Backend & analytics'], ['io/github/jan/supabase', 'Supabase (Kotlin)', 'Backend & analytics'],
  ['com/parse', 'Parse', 'Backend & analytics'], ['com/amazonaws', 'AWS SDK', 'Backend & analytics'],
  ['com/google/android/play/core', 'Play Core (review/update)', 'Backend & analytics'],
  ['com/google/android/play/core/review', 'Play In-App Review', 'Backend & analytics'],
  ['retrofit2', 'Retrofit', 'Network & data'], ['okhttp3', 'OkHttp', 'Network & data'], ['io/ktor', 'Ktor', 'Network & data'],
  ['com/android/volley', 'Volley', 'Network & data'], ['com/google/gson', 'Gson', 'Network & data'],
  ['com/squareup/moshi', 'Moshi', 'Network & data'], ['kotlinx/serialization', 'kotlinx.serialization', 'Network & data'],
  ['androidx/room', 'Room', 'Network & data'], ['io/realm', 'Realm', 'Network & data'],
  ['androidx/datastore', 'DataStore', 'Network & data'], ['app/cash/sqldelight', 'SQLDelight', 'Network & data'],
  ['com/orhanobut/hawk', 'Hawk prefs', 'Network & data'], ['io/objectbox', 'ObjectBox', 'Network & data'],
  ['dagger/hilt', 'Hilt', 'Architecture'], ['dagger', 'Dagger', 'Architecture'], ['org/koin', 'Koin', 'Architecture'],
  ['io/reactivex', 'RxJava', 'Architecture'], ['kotlinx/coroutines', 'Kotlin Coroutines', 'Architecture'],
  ['org/greenrobot/eventbus', 'EventBus', 'Architecture'], ['androidx/navigation', 'Jetpack Navigation', 'Architecture'],
  ['androidx/lifecycle', 'Jetpack Lifecycle/ViewModel', 'Architecture'], ['androidx/work', 'WorkManager', 'Architecture'],
  ['androidx/paging', 'Paging', 'Architecture'], ['androidx/databinding', 'Data Binding', 'Architecture'],
  ['androidx/compose/ui', 'Jetpack Compose', 'UI'], ['androidx/compose/material3', 'Compose Material 3', 'UI'],
  ['com/google/android/material', 'Material Components (Views)', 'UI'], ['androidx/recyclerview', 'RecyclerView', 'UI'],
  ['androidx/viewpager2', 'ViewPager2', 'UI'], ['com/facebook/shimmer', 'Shimmer', 'UI'],
  ['com/airbnb/lottie', 'Lottie', 'UI'], ['app/rive', 'Rive', 'UI'], ['com/github/penfeizhou', 'APNG/WebP animation', 'UI'],
  ['com/intuit/sdp', 'SDP sizes', 'UI'], ['de/hdodenhof/circleimageview', 'CircleImageView', 'UI'],
  ['com/bumptech/glide', 'Glide', 'Images & media'], ['coil', 'Coil', 'Images & media'], ['coil3', 'Coil 3', 'Images & media'],
  ['com/squareup/picasso', 'Picasso', 'Images & media'], ['com/facebook/fresco', 'Fresco', 'Images & media'],
  ['com/facebook/drawee', 'Fresco', 'Images & media'],
  ['com/google/android/exoplayer2', 'ExoPlayer', 'Images & media'], ['androidx/media3', 'Media3', 'Images & media'],
  ['androidx/camera', 'CameraX', 'Images & media'], ['com/otaliastudios/cameraview', 'CameraView', 'Images & media'],
  ['com/google/mlkit', 'ML Kit', 'Images & media'], ['org/tensorflow/lite', 'TensorFlow Lite', 'Images & media'],
  ['com/arthenica/ffmpegkit', 'FFmpegKit', 'Images & media'], ['com/arthenica/mobileffmpeg', 'Mobile FFmpeg', 'Images & media'],
  ['com/daasuu/mp4compose', 'Mp4Composer', 'Images & media'], ['org/opencv', 'OpenCV', 'Images & media'],
  ['com/caverock/androidsvg', 'AndroidSVG', 'Images & media'], ['com/google/zxing', 'ZXing QR', 'Images & media'],
  ['com/journeyapps/barcodescanner', 'ZXing embedded', 'Images & media'],
  ['ja/burhanrashid52/photoeditor', 'PhotoEditor (layers/text/stickers)', 'Editor'],
  ['com/xiaopo/flying/sticker', 'StickerView', 'Editor'], ['com/yalantis/ucrop', 'uCrop', 'Editor'],
  ['com/canhub/cropper', 'CanHub Image Cropper', 'Editor'], ['com/theartofdev/edmodo/cropper', 'Android-Image-Cropper', 'Editor'],
  ['com/isseiaoki/simplecropview', 'SimpleCropView', 'Editor'],
  ['jp/co/cyberagent/android/gpuimage', 'GPUImage filters', 'Editor'], ['com/zomato/photofilters', 'PhotoFilters', 'Editor'],
  ['com/github/chrisbanes/photoview', 'PhotoView (zoom)', 'Editor'], ['com/skydoves/colorpickerview', 'ColorPickerView', 'Editor'],
  ['yuku/ambilwarna', 'AmbilWarna colour picker', 'Editor'], ['com/jaredrummler/android/colorpicker', 'ColorPicker', 'Editor'],
  ['top/defaults/colorpicker', 'ColorPicker', 'Editor'], ['com/flask/colorpicker', 'Color Picker', 'Editor'],
  ['com/github/dhaval2404/imagepicker', 'ImagePicker', 'Editor'], ['com/esafirm/imagepicker', 'ImagePicker', 'Editor'],
  ['com/github/barteksc/pdfviewer', 'PDF viewer', 'Export'], ['com/itextpdf', 'iText PDF', 'Export'],
  ['com/tom_roush/pdfbox', 'PDFBox Android', 'Export'], ['com/shockwave/pdfium', 'PdfiumAndroid', 'Export'],
];
const FRAMEWORK_PREFIX = /^(java|javax|android|dalvik|sun|org\/w3c|org\/xml|org\/json|org\/xmlpull|org\/apache\/http)\//;

// ───────────────────────── DEX ─────────────────────────
function parseDex(buf) {
  if (buf.toString('latin1', 0, 4) !== 'dex\n') return null;
  const sN = buf.readUInt32LE(0x38), sOff = buf.readUInt32LE(0x3c);
  const tOff = buf.readUInt32LE(0x44);
  const cN = buf.readUInt32LE(0x60), cOff = buf.readUInt32LE(0x64);
  const str = new Array(sN);
  for (let i = 0; i < sN; i++) {
    let p = buf.readUInt32LE(sOff + i * 4);
    while (buf[p] & 0x80) p++;
    p++;
    const e = buf.indexOf(0, p);
    str[i] = buf.toString('utf8', p, e < 0 ? p : e);
  }
  const classes = [];
  for (let i = 0; i < cN; i++) {
    const typeIdx = buf.readUInt32LE(cOff + i * 32);
    const d = str[buf.readUInt32LE(tOff + typeIdx * 4)];
    if (d && d[0] === 'L') classes.push(d.slice(1, -1));
  }
  return { strings: str, classes };
}

// ───────────────────────── Collect ─────────────────────────
const report = [];
const md = (s = '') => report.push(s);
const uniq = (a) => [...new Set(a)];
const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
const kb = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

// Manifest
let manifestEls = [];
safe('manifest', () => {
  const b = archive.get('AndroidManifest.xml');
  if (!b) { notes.push('No AndroidManifest.xml found'); return; }
  manifestEls = b[0] === 0x3c || b.toString('utf8', 0, 64).trimStart().startsWith('<')
    ? parseTextXML(b.toString('utf8')) : parseAXML(b);
});
const byTag = (t) => manifestEls.filter((e) => e.tag === t);
const manifestEl = byTag('manifest')[0] || { attrs: {} };
const pkg = manifestEl.attrs.package || '';
const fq = (n) => (!n ? '' : n.startsWith('.') ? pkg + n : n.includes('.') ? n : `${pkg}.${n}`);
const usesSdk = byTag('uses-sdk')[0] || { attrs: {} };

// DEX / sources
const dexNames = names.filter((n) => /^classes\d*\.dex$/.test(n));
let allClasses = []; let dexStrings = [];
for (const n of dexNames) safe(`dex ${n}`, () => {
  const d = parseDex(archive.get(n));
  if (d) { allClasses = allClasses.concat(d.classes); dexStrings = dexStrings.concat(d.strings); }
});
if (jadxSourcesDir) safe('jadx sources', () => {
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, f.name);
      if (f.isDirectory()) walk(full);
      else if (f.name.endsWith('.java')) allClasses.push(path.relative(jadxSourcesDir, full).split(path.sep).join('/').replace(/\.java$/, ''));
    }
  };
  walk(jadxSourcesDir);
});
const classSet = allClasses;
const typeRefs = new Set(dexStrings.filter((s) => s.length > 2 && s[0] === 'L' && s.endsWith(';')));
const refs = (d) => typeRefs.has(d);

// Package census
const pkgCount = new Map();
for (const c of classSet) {
  if (FRAMEWORK_PREFIX.test(c + '/')) continue;
  const parts = c.split('/'); parts.pop();
  for (let depth = 2; depth <= Math.min(4, parts.length); depth++) {
    const k = parts.slice(0, depth).join('/');
    pkgCount.set(k, (pkgCount.get(k) || 0) + 1);
  }
}
const countUnder = (prefix) => {
  let c = 0; const pre = prefix + '/';
  for (const cl of classSet) if (cl.startsWith(pre)) c++;
  return c;
};
const libHits = [];
for (const [prefix, name, cat] of LIBS) {
  const c = countUnder(prefix);
  if (c > 0) libHits.push({ prefix, name, cat, c });
}
// drop a generic hit if a more specific one with the same name/prefix family exists (e.g. dagger vs dagger/hilt is kept: different names)
// Activities: app screens vs SDK/library screens
const libPrefixDot = LIBS.map(([p]) => p.replace(/\//g, '.') + '.').concat(['androidx.', 'com.google.', 'com.facebook.', 'com.android.', 'android.']);
const SDK_PKG_WORDS = /(^|\.)(ads?|adview|adsdk|mraid|vast|interstitial|rewarded|mediation|adapter|offerwall|playable)(\.|$)/i;
const SDK_CLASS = /(^|[.a-z])(Ads?|Mraid|Vast|Interstitial|Rewarded|Offerwall)[A-Za-z]*Activity$/; // case-sensitive: PadsActivity ≠ AdsActivity
const pkgFamily = pkg.split('.').slice(0, 2).join('.');
const isLib = (n) => !n.startsWith(pkgFamily + '.') && (libPrefixDot.some((p) => n.startsWith(p)) || SDK_PKG_WORDS.test(n) || SDK_CLASS.test(n));
const acts = byTag('activity').concat(byTag('activity-alias')).map((a) => ({ ...actInfo(a), alias: a.tag === 'activity-alias', target: fq(a.attrs.targetActivity || '') }));
function actInfo(a) {
  const filters = a.children.filter((c) => c.tag === 'intent-filter');
  const kids = filters.flatMap((f) => f.children);
  const launcher = kids.some((k) => k.tag === 'category' && /LAUNCHER/.test(k.attrs.name || ''));
  const links = kids.filter((k) => k.tag === 'data' && (k.attrs.scheme || k.attrs.host))
    .map((k) => `${k.attrs.scheme || ''}://${k.attrs.host || ''}${k.attrs.path || k.attrs.pathPrefix || k.attrs.pathPattern || ''}`);
  return { name: fq(a.attrs.name || a.attrs.targetActivity), launcher, links };
}
const appActs = acts.filter((a) => !isLib(a.name)); const libActs = acts.filter((a) => isLib(a.name));
// App code families = first two segments of the package and of app activities / application class (e.g. com.bandlab.*, com.agminstruments.*)
const appEl = byTag('application')[0] || { attrs: {} };
const appFamilies = uniq([pkg, fq(appEl.attrs.name), ...appActs.map((a) => a.name)].filter(Boolean)
  .map((n) => n.split('.').slice(0, 2).join('/')).filter((f) => f.includes('/') && !/^(android|androidx|java|kotlin|com\/google|com\/android)$/.test(f)
    && !LIBS.some(([p]) => p === f || p.startsWith(f + '/') && f !== pkg.split('.').slice(0, 2).join('/'))));
const appClasses = classSet.filter((c) => appFamilies.some((f) => c.startsWith(f + '/')));
const obfShare = appClasses.length
  ? Math.round(100 * appClasses.filter((c) => c.split('/').pop().replace(/\$.*/, '').length <= 2).length / appClasses.length) : null;

// Unity il2cpp: screen / presenter / nav-arg class names live in global-metadata.dat
let unity = null;
safe('unity metadata', () => {
  const m = names.find((n) => /assets\/bin\/Data\/Managed\/Metadata\/global-metadata\.dat$/.test(n));
  if (!m) return;
  const b = archive.get(m); if (!b) return;
  const t = b.toString('latin1');
  const ids = uniq(t.match(/[A-Z][A-Za-z0-9_]{3,60}/g) || []);
  const ENGINE = /(Runtime|Visual|Element|Debug|Editor|Internal|Native|Atlas|Mesh|Render|Texture|Cursor|Focus|Mouse|Keyboard|Layout|Collection|TreeView|ListView|ScrollView|TabView|SplitView|Group|Code|Print|Clear|Flash|Safe|Touch|Full|Exclusive|Before|Resolve|Configure|Release|Allow|Draw|Disable|Enable|Dispose|Attach|Detach|Change|Hide|Show|Display|Initialize|Create|Get|Set|Is|Has|Try|Invoke|Register|Remove|Update|Lower|Higher|Push|Pop)/;
  const stripped = (re) => ids.filter((s) => re.test(s)).map((s) => s.replace(re, '')).filter((s) => s.length > 2);
  const fromNav = stripped(/(NavArgs|Presenter|ScreenPresenter|ViewModel)$/);
  const screenNames = ids.filter((s) => /(Screen|ScreenView|Page|Popup|Dialog)$/.test(s) && !ENGINE.test(s.replace(/(Screen|ScreenView|Page|Popup|Dialog)$/, '')) && s.length > 9);
  const screens = uniq([...screenNames.map((s) => s.replace(/(ScreenView|Screen)$/, '')), ...fromNav.map((s) => s.replace(/Screen$/, ''))]).filter((s) => !ENGINE.test(s)).sort();
  const nav = ids.filter((s) => /(NavArgs|Presenter|ViewModel)$/.test(s)).sort();
  // strong = a screen name that also has a NavArgs / Presenter class (real app screens, not engine noise)
  const idSet = new Set(ids);
  const strong = screens.filter((s) => ['NavArgs', 'Presenter', 'ScreenPresenter', 'PanelPresenter', 'ScreenNavArgs'].some((x) => idSet.has(s + x)));
  const vm = (t.match(/\b\d{4}\.\d+\.\d+[a-z]\d+\b/) || [])[0] || '';
  unity = { encrypted: b.readUInt32LE(0) !== 0xfab11baf, screens, strong, nav, version: vm };
  const urlsU = t.match(/https?:\/\/[\x21-\x7e]{4,200}/g) || [];
  for (const u of urlsU) dexStrings.push(u);
});

// Resources (arsc): global pool (all languages + file paths) and default-locale <string> entries with keys
let arscStrings = []; const defaultStrings = []; // [key, value]
function parseArscDefaults(b, globalPool) {
  let p = b.readUInt16LE(2);
  p += b.readUInt32LE(p + 4); // skip global string pool
  while (p + 8 <= b.length) {
    const pType = b.readUInt16LE(p), pH = b.readUInt16LE(p + 2), pSize = b.readUInt32LE(p + 4);
    if (pSize < 8) break;
    if (pType === 0x0200) {
      const typeNames = parseStringPool(b, p + b.readUInt32LE(p + 268));
      const keyNames = parseStringPool(b, p + b.readUInt32LE(p + 276));
      let q = p + pH;
      while (q + 8 <= p + pSize) {
        const t = b.readUInt16LE(q), h = b.readUInt16LE(q + 2), sz = b.readUInt32LE(q + 4);
        if (sz < 8) break;
        if (t === 0x0201 && typeNames[b[q + 8] - 1] === 'string' && b[q + 28] === 0 && b[q + 29] === 0) {
          const flags = b[q + 9], count = b.readUInt32LE(q + 12), eStart = b.readUInt32LE(q + 16);
          const offs = [];
          for (let i = 0; i < count; i++) {
            if (flags & 0x01) offs.push(b.readUInt16LE(q + h + i * 4 + 2) * 4); // sparse
            else if (flags & 0x02) { const o = b.readUInt16LE(q + h + i * 2); if (o !== 0xffff) offs.push(o * 4); } // offset16
            else { const o = b.readUInt32LE(q + h + i * 4); if (o !== 0xffffffff) offs.push(o); }
          }
          for (const o of offs) {
            const e = q + eStart + o;
            const eSize = b.readUInt16LE(e), eFlags = b.readUInt16LE(e + 2);
            let key, dt, data;
            if (eFlags & 0x0008) { key = eSize; dt = eFlags >> 8; data = b.readUInt32LE(e + 4); } // compact entry
            else if (eFlags & 0x0001) continue; // complex/map entry
            else { key = b.readUInt32LE(e + 4); dt = b[e + 8 + 3]; data = b.readUInt32LE(e + 8 + 4); }
            if (dt === 0x03 && globalPool[data] !== undefined) defaultStrings.push([keyNames[key] || `#${key}`, globalPool[data]]);
          }
        }
        q += sz;
      }
    }
    p += pSize;
  }
}
safe('resources.arsc', () => {
  const b = archive.get('resources.arsc');
  if (!b || b.readUInt16LE(0) !== 0x0002) return;
  const off = b.readUInt16LE(2);
  if (b.readUInt16LE(off) === 0x0001) arscStrings = parseStringPool(b, off);
  safe('arsc default strings', () => parseArscDefaults(b, arscStrings));
});
// Text strings.xml (jadx folder)
safe('strings.xml', () => {
  const b = archive.get('res/values/strings.xml');
  if (b) b.toString('utf8').replace(/<string\s+name="([^"]*)"[^>]*>([\s\S]*?)<\/string>/g, (_, k, v) => {
    const val = v.replace(/\\'/g, "'"); arscStrings.push(val); defaultStrings.push([k, val]);
  });
});
const resPaths = uniq(arscStrings.filter((s) => /^res\//.test(s)));
const uiStrings = uniq(arscStrings.filter((s) => s && !/^res\//.test(s) && /[A-Za-zÀ-￿]/.test(s) && s.length <= 400));

// Framework detection
const has = (re) => names.some((n) => re.test(n));
const fw = [];
const libSo = names.filter((n) => /^lib\/[^/]+\/[^/]+\.so$/.test(n));
if (has(/^lib\/[^/]+\/libflutter\.so$/) || has(/^assets\/flutter_assets\//)) fw.push('Flutter (Dart AOT in libapp.so)');
if (has(/^assets\/index\.android\.bundle$/)) {
  const b = archive.get('assets/index.android.bundle');
  const hermes = b && b.length > 4 && b[0] === 0xc6 && b[1] === 0x1f && b[2] === 0xbc && b[3] === 0x03;
  fw.push(`React Native (${hermes ? 'Hermes bytecode bundle' : 'plain JS bundle'}, ${kb(sizeOf('assets/index.android.bundle'))})`);
}
// A base APK from a split install has no lib/ folder, so also look for Unity's data folder and player classes.
if (has(/libunity\.so$/) || has(/^assets\/bin\/Data\//) || countUnder('com/unity3d/player') > 0) fw.push('Unity');
if (has(/^assets\/(www|public)\/index\.html$/)) fw.push(has(/capacitor\.config\.json$/) ? 'Capacitor (web)' : 'Cordova / Ionic (web)');
if (has(/^assemblies\//) || has(/libmonodroid\.so$/)) fw.push('Xamarin / .NET MAUI');
if (countUnder('org/jetbrains/compose') > 0) fw.push('Compose Multiplatform');
const composeN = countUnder('androidx/compose/ui');
const layoutFiles = names.filter((n) => /^res\/layout[^/]*\/[^/]+\.xml$/.test(n));
if (!fw.length && !classSet.length) fw.push('Unknown — no dex/sources found (resource-only split or extracted folder without code)');
else if (!fw.length || composeN) {
  const kotlin = countUnder('kotlin') > 0 || has(/\.kotlin_module$/);
  const ui = composeN && layoutFiles.length > 40 ? 'Compose + Views (hybrid)' : composeN ? 'Jetpack Compose' : 'Android Views (XML layouts)';
  fw.push(`${fw.length ? 'Android host: ' : 'Native '}${kotlin ? 'Kotlin' : 'Java'} · ${ui}`);
}

// Flutter Dart packages
let dartPkgs = [];
safe('flutter libapp', () => {
  const so = names.find((n) => /^lib\/arm64-v8a\/libapp\.so$/.test(n)) || names.find((n) => /^lib\/[^/]+\/libapp\.so$/.test(n));
  if (!so) return;
  const t = archive.get(so).toString('latin1');
  const m = new Map(); const re = /package:([a-z0-9_]+)\//g; let x;
  while ((x = re.exec(t))) m.set(x[1], (m.get(x[1]) || 0) + 1);
  dartPkgs = top(m, 60).map(([k, v]) => `${k} (${v})`);
  dexStrings = dexStrings.concat(t.match(/https?:\/\/[\x21-\x7e]{4,200}/g) || []);
});
safe('rn bundle urls', () => {
  const b = archive.get('assets/index.android.bundle');
  if (b) dexStrings = dexStrings.concat(b.toString('latin1').match(/https?:\/\/[\x21-\x7e]{4,200}/g) || []);
});

// URLs
const NOISE_HOST = /(schemas\.android\.com|www\.w3\.org|ns\.adobe\.com|xmlpull\.org|apache\.org|xml\.org|purl\.org|json-schema\.org|example\.com|localhost|127\.0\.0\.1|github\.com\/square|goo\.gl\/[a-z]*$)/i;
const urlRe = /\bhttps?:\/\/[^\s"'<>\\`{}|^]+/g;
const urlSet = new Set();
for (const list of [dexStrings, uiStrings]) {
  for (const s of list) {
    if (!s || s.indexOf('http') < 0) continue;
    const m = s.match(urlRe);
    if (m) for (const u of m) urlSet.add(u.replace(/[),.;\]]+$/, ''));
  }
}
const urls = [...urlSet].filter((u) => !NOISE_HOST.test(u)).sort();
const hostCount = new Map();
for (const u of urls) { const h = (u.match(/^https?:\/\/([^/:?#]+)/) || [])[1]; if (h) hostCount.set(h, (hostCount.get(h) || 0) + 1); }

// Assets
const assets = names.filter((n) => n.startsWith('assets/'));
const assetDirs = new Map();
for (const n of assets) {
  const parts = n.split('/');
  const key = parts.length > 2 ? parts.slice(0, Math.min(3, parts.length - 1)).join('/') : 'assets/(root)';
  const v = assetDirs.get(key) || { files: 0, bytes: 0, ext: new Map() };
  v.files++; v.bytes += sizeOf(n);
  const ext = (path.extname(n).slice(1) || 'none').toLowerCase();
  v.ext.set(ext, (v.ext.get(ext) || 0) + 1);
  assetDirs.set(key, v);
}
const fonts = names.filter((n) => /\.(ttf|otf|woff2?)$/i.test(n));
const jsonAssets = assets.filter((n) => /\.json$/i.test(n));
let lottieN = 0; const plainJson = [];
for (const n of jsonAssets.slice(0, 600)) {
  const b = archive.get(n); if (!b) continue;
  const head = b.subarray(0, 3000).toString('utf8');
  if (/"layers"\s*:/.test(head) && /"fr"\s*:/.test(head) && /"(ip|op)"\s*:/.test(head)) lottieN++;
  else plainJson.push(n);
}
const zipAssets = assets.filter((n) => /\.(zip|pack|tpl|bundle)$/i.test(n));
const TEMPLATE_RE = /templat|invit|card|design|poster|frame|sticker|backgr|\bbg\b|_bg|bg_|overlay|categor|catalog|theme|layout|element|ornament|shape/i;
// assets shipped by ad/attribution SDKs (Mintegral templates, Fyber end cards, AppLovin/Meta viewers…) are not the app's content
const AD_ASSET_RE = /^assets\/(template\/|iads\/|ad-viewer\/|audience_network\/|bm_networks\/|com\/appsflyer\/|dexopt\/)|^assets\/(fyb_|mbridge|pangle|applovin|ironsource|bigo|chartboost|vungle|inmobi|moloco|com\.moloco|unity-?ads|ogury|smaato|mraid|omsdk|aps-|dtb-|ad\.html|android_bridge|braze-)/i;
// resource strings from ad/analytics SDKs (keys), kept out of themes and editor signals
const SDK_KEY_RE = /^(applovin|al_|axon|mbridge|tt_|pangle|ironsource|is_|inmobi|ia_|com_facebook|fb_|admob|gma_|watermark_label|bigo|ogury|smaato|moloco|chartboost|vungle|unity_|exo_|mtrl|material_|abc_|m3_|common_google|zs_|zui_|braze|com_braze|appsflyer)/i;
const templatePaths = names.filter((n) => !AD_ASSET_RE.test(n) && (n.startsWith('assets/') || n.startsWith('res/raw/')) && TEMPLATE_RE.test(n));

// Bundled content: the app's own data/media files in assets/ and res/raw/ (packs, catalogues, templates,
// lessons, audio, fonts, models…), minus SDK/ad files and engine code. Rule: apk-analysis.md §5.
const CONTENT_EXT_RE = /\.(zip|json|flac|wav|mp3|ogg|opus|m4a|aac|mid|midi|pd|sf2|webp|png|jpe?g|gif|svg|mp4|webm|ttf|otf|db|sqlite|realm|tflite|onnx|lottie|riv|csv|pack|tpl|bundle|resource|unity3d|bank|bin)$/i;
const RAW_SDK_RE = /(omsdk|omid|mraid|adapter_|inmobi|mintegral|mbridge|applovin|firebase|keep|cronet|billingclient|ironsource|vungle|pangle|bigo|moloco|ogury|chartboost|facebook|admob|gma_|amazon|aps_|dtb|unity_?ads|zendesk|vendor_list|agap_|consent)/i;
const contentFiles = names.filter((n) => (n.startsWith('assets/') || /^res\/raw[^/]*\//.test(n))
  && !AD_ASSET_RE.test(n) && !RAW_SDK_RE.test(path.basename(n)) && !/^assets\/bin\/Data\/Managed\//.test(n)
  && CONTENT_EXT_RE.test(n));
const contentBytes = contentFiles.reduce((a, n) => a + sizeOf(n), 0);
const contentExt = new Map();
for (const n of contentFiles) { const e = path.extname(n).slice(1).toLowerCase(); contentExt.set(e, (contentExt.get(e) || 0) + 1); }
// res/raw content is peeked first: apps often ship their starter pack or catalogue there (Groovepad: res/raw/i0.zip, presets_config_v2.zip)
const rawContent = contentFiles.filter((n) => /^res\/raw/.test(n));

// JSON schema peeks
function shape(v, depth = 0) {
  if (Array.isArray(v)) return v.length ? `[${v.length}× ${shape(v[0], depth + 1)}]` : '[]';
  if (v && typeof v === 'object') {
    if (depth >= 3) return '{…}';
    const ks = Object.keys(v).slice(0, 18);
    return '{ ' + ks.map((k) => `${k}: ${shape(v[k], depth + 1)}`).join(', ') + (Object.keys(v).length > 18 ? ', …' : '') + ' }';
  }
  if (typeof v === 'string') return v.length > 40 ? `"${v.slice(0, 37)}…"` : JSON.stringify(v);
  return String(v);
}
const schemaOut = ['# Asset schema peeks', '', 'Top-level structure of sample JSON / zip assets (template-format clues). Values truncated.', ''];
safe('schema peeks', () => {
  const rawJson = rawContent.filter((n) => /\.json$/i.test(n) && sizeOf(n) < 3 * 1048576).slice(0, 4);
  const cands = rawJson.concat(plainJson.filter((n) => TEMPLATE_RE.test(n)).concat(plainJson.filter((n) => !TEMPLATE_RE.test(n)))
    .filter((n) => sizeOf(n) < 3 * 1048576).slice(0, 8));
  for (const n of cands) {
    const b = archive.get(n); if (!b) continue;
    try { schemaOut.push(`## ${n} (${kb(sizeOf(n))})`, '```', shape(JSON.parse(b.toString('utf8').replace(/^﻿/, ''))), '```', ''); }
    catch { schemaOut.push(`## ${n}`, '(not valid JSON — maybe encrypted/obfuscated)', ''); }
  }
  const rawZips = rawContent.filter((n) => /\.zip$/i.test(n)).slice(0, 4);
  for (const n of rawZips.concat(zipAssets.slice(0, 4))) {
    const b = archive.get(n); if (!b) continue;
    try {
      const z = readZip(b); const inner = [...z.entries.keys()];
      schemaOut.push(`## ${n} (zip, ${inner.length} files)`, inner.slice(0, 25).map((x) => `- ${x}`).join('\n'));
      const j = inner.find((x) => /\.json$/i.test(x));
      if (j) { try { schemaOut.push('', `${j}:`, '```', shape(JSON.parse(z.get(j).toString('utf8').replace(/^﻿/, ''))), '```'); } catch { /* ignore */ } }
      schemaOut.push('');
    } catch { schemaOut.push(`## ${n}`, '(not a readable zip — maybe encrypted)', ''); }
  }
});

// Editor / engine signals
const signals = [];
const sig = (cond, text) => { if (cond) signals.push(text); };
sig(refs('Landroid/view/ScaleGestureDetector;'), 'Custom gesture handling (ScaleGestureDetector) → likely custom Canvas/View editor');
sig(refs('Landroid/graphics/Matrix;') && refs('Landroid/graphics/Canvas;'), 'android.graphics Matrix + Canvas used (custom drawing / transforms)');
sig(refs('Landroid/webkit/WebView;') && assets.some((n) => !AD_ASSET_RE.test(n) && /\.(html|js)$/i.test(n)), 'WebView + HTML/JS in app assets → possible web-based editor');
sig(refs('Landroid/graphics/pdf/PdfDocument;'), 'PDF export via android.graphics.pdf.PdfDocument (SDKs use it too: confirm in app code)');
sig(refs('Landroid/media/MediaCodec;') || refs('Landroid/media/MediaMuxer;'), 'Video encoding (MediaCodec/MediaMuxer) → video export (ExoPlayer and ad SDKs use it too: confirm in app code)');
sig(refs('Landroidx/core/content/FileProvider;'), 'FileProvider → file sharing/export');
sig(countUnder('androidx/compose/foundation/gestures') > 0 && composeN > 0, 'Compose gestures available (transform/drag) — Compose editor possible');
sig(dexStrings.some((s) => /^(undo|redo)$/i.test(s)) || uiStrings.some((s) => /^(undo|redo)$/i.test(s)), 'Undo / redo present');
sig(defaultStrings.some(([k, v]) => !SDK_KEY_RE.test(k) && /watermark/i.test(k + ' ' + v)), 'Watermark strings in app resources');
sig(uiStrings.some((s) => /\brsvp\b/i.test(s)), 'RSVP strings present');
safe('web editor libs', () => {
  for (const n of assets.filter((x) => /\.js$/i.test(x)).slice(0, 60)) {
    const t = (archive.get(n) || Buffer.alloc(0)).subarray(0, 400000).toString('latin1');
    if (/fabric\.(Canvas|Object)|fabric\.js/i.test(t)) signals.push(`fabric.js editor in ${n}`);
    if (/Konva\.(Stage|Layer)/.test(t)) signals.push(`Konva editor in ${n}`);
    if (/PIXI\./.test(t)) signals.push(`PixiJS in ${n}`);
  }
});

// UI strings by theme
const THEMES = {
  'Premium / paywall': /premium|pro\b|subscri|trial|unlock|remove ads|ad[- ]free|lifetime|per (week|month|year)|vip/i,
  'Templates / content': /templat|invitation|\binvite|\bcards?\b|wedding|birthday|baby shower|anniversary|categor|poster|flyer|\bpacks?\b|preset/i,
  'Audio / music': /\b(pads?|loops?|beats?|bpm|tempo|record(ing|s)?|tracks?|samples?|drums?|bass|metronome|latency|mix(er)?|fx|effects?|lessons?|songs?|instruments?)\b/i,
  'Editor tools': /\bfont|sticker|text\b|background|layer|crop|filter|colou?r|align|opacity|shadow|undo|redo|frame|photo/i,
  'Export / share': /export|save to|download|share|pdf|video|gif|png|jpe?g|quality|hd\b|rsvp|link/i,
  'Onboarding / auth': /welcome|get started|sign in|log ?in|sign up|continue with|onboard|let'?s/i,
};
// preview only readable (mostly-ASCII) copy, not identifiers or markup; strings.txt keeps every language
const previewSource = defaultStrings.length ? uniq(defaultStrings.filter(([k]) => !SDK_KEY_RE.test(k)).map(([, v]) => v)) : uiStrings;
const readable = previewSource.filter((s) => s.length <= 90 && /\s|^[A-Z][a-z]/.test(s) && !/[;=<>{}]|^(com|android|androidx)\./.test(s)
  && s.replace(/[^\x20-\x7e]/g, '').length / s.length > 0.95 && !/[àèéìòùçñäöüß]/i.test(s));
const byTheme = {};
for (const [k, re] of Object.entries(THEMES)) byTheme[k] = readable.filter((s) => re.test(s)).slice(0, 18);

// ───────────────────────── Write report ─────────────────────────
const totalBytes = names.reduce((a, n) => a + sizeOf(n), 0);
md(`# APK scan — ${path.basename(inputAbs)}`);
md('');
md(`- **Container:** ${containerInfo} · ${names.length} files · ${kb(totalBytes)} uncompressed`);
md(`- **Package:** \`${pkg || '?'}\` · version ${manifestEl.attrs.versionName || '?'} (${manifestEl.attrs.versionCode || '?'}) · minSdk ${usesSdk.attrs.minSdkVersion || '?'} · targetSdk ${usesSdk.attrs.targetSdkVersion || '?'}`);
md(`- **Code:** ${dexNames.length} dex · ${classSet.length} classes${appClasses.length ? ` · ${appClasses.length} in app package` : ''}${obfShare !== null ? ` · ~${obfShare}% of app classes obfuscated` : ''}`);
md('');
md('## Framework');
fw.forEach((f) => md(`- ${f}`));
if (dartPkgs.length) md(`- Dart packages (from libapp.so): ${dartPkgs.join(', ')}`);
md('');

md('## Screens (activities)');
const iconAliases = appActs.filter((a) => a.alias && a.launcher);
appActs.filter((a) => !(a.alias && a.launcher)).forEach((a) => md(`- ${a.launcher ? '🚀 ' : ''}\`${a.name.replace(pkg + '.', '…')}\`${a.links.length ? ` — deep links: ${uniq(a.links).join(', ')}` : ''}`));
if (iconAliases.length) md(`- 🚀 Launcher icon aliases (${iconAliases.length}, alternate/seasonal app icons → ${uniq(iconAliases.map((a) => a.target)).join(', ')}): ${iconAliases.map((a) => a.name.split('.').pop()).join(', ')}`);
if (!appActs.length) md('- (none found in app code — single-activity app, Compose/Flutter/Unity, or names obfuscated)');
if (libActs.length) md(`- SDK / library activities (${libActs.length}, not app screens): ${uniq(libActs.map((a) => a.name.split('.').slice(0, 3).join('.'))).join(', ')}`);
md(`- App code families: ${appFamilies.map((f) => '`' + f.replace(/\//g, '.') + '.*`').join(', ') || '—'}`);
md('');
if (unity) {
  md('## Unity screens (from il2cpp global-metadata.dat)');
  if (unity.encrypted) md('- Metadata looks encrypted/obfuscated (no standard magic) — names below may be incomplete.');
  const uv = unity.version || (defaultStrings.find(([k]) => /unity_version/.test(k)) || [])[1];
  if (uv) md(`- Unity version: ${uv}`);
  md(`- **App screens (have Presenter/NavArgs — high confidence, ${unity.strong.length}):** ${unity.strong.join(', ') || '—'}`);
  md(`- Other *Screen/*Page/*Popup names (${unity.screens.length - unity.strong.length}, may include engine noise): ${unity.screens.filter((s) => !unity.strong.includes(s)).slice(0, 60).join(', ') || '—'}`);
  md(`- Presenters / view models / nav args: ${unity.nav.slice(0, 80).join(', ') || '—'}`);
  md('- Full lists → `unity-screens.txt`');
  md('');
}

const layoutNames = uniq(layoutFiles.concat(resPaths.filter((p) => /^res\/layout/.test(p))).map((n) => path.basename(n, '.xml'))).sort();
const navFiles = uniq(names.filter((n) => /^res\/navigation[^/]*\//.test(n)).concat(resPaths.filter((p) => /^res\/navigation/.test(p))).map((n) => path.basename(n, '.xml')));
const menuFiles = uniq(names.filter((n) => /^res\/menu[^/]*\//.test(n)).concat(resPaths.filter((p) => /^res\/menu/.test(p))).map((n) => path.basename(n, '.xml')));
const fontRes = uniq(names.filter((n) => /^res\/font[^/]*\//.test(n)).map((n) => path.basename(n)));
md('## Layouts · navigation · menus');
md(`- ${layoutNames.length} layouts${layoutNames.length && layoutNames.filter((n) => n.length <= 3).length > layoutNames.length / 2 ? ' (resource names obfuscated)' : ''}. Screen-like: ${layoutNames.filter((n) => /^(activity|fragment|screen|dialog|bottom_?sheet|sheet|layout_editor|editor)/i.test(n)).slice(0, 60).join(', ') || '—'}`);
md(`- Navigation graphs: ${navFiles.join(', ') || '—'} · Menus: ${menuFiles.join(', ') || '—'}`);
md('- Full list → `layouts.txt`');
md('');

md('## Permissions');
md(byTag('uses-permission').concat(byTag('uses-permission-sdk-23')).map((p) => (p.attrs.name || '').replace('android.permission.', '')).filter(Boolean).join(' · ') || '—');
md('');

md('## Libraries & SDKs');
const cats = uniq(libHits.map((l) => l.cat));
for (const c of cats) md(`- **${c}:** ${libHits.filter((l) => l.cat === c).sort((a, b) => b.c - a.c).map((l) => `${l.name} (${l.c})`).join(', ')}`);
if (!libHits.length) md('- (no known libraries matched — non-native framework or heavy obfuscation; see packages.txt)');
md('');

md('## Biggest code packages (non-framework)');
const depth3 = top(new Map([...pkgCount].filter(([k]) => k.split('/').length === 3)), 25);
md(depth3.map(([k, v]) => `\`${k.replace(/\//g, '.')}\` ${v}`).join(' · ') || '—');
md('');

md('## Native libraries');
md(uniq(libSo.map((n) => path.basename(n))).join(', ') || '—');
md(`ABIs: ${uniq(libSo.map((n) => n.split('/')[1])).join(', ') || '—'}`);
md('');

md('## Assets');
md(`- ${assets.length} asset files · ${fonts.length} font files${fontRes.length ? ` (res/font: ${fontRes.length})` : ''} · ${lottieN} Lottie JSON · ${plainJson.length} other JSON · ${zipAssets.length} zip/pack files`);
for (const [k, v] of top(new Map([...assetDirs].map(([k, v]) => [k, v.files])), 20)) {
  const d = assetDirs.get(k);
  md(`- \`${k}\` — ${v} files, ${kb(d.bytes)} (${top(d.ext, 4).map(([e, c]) => `${e}:${c}`).join(' ')})`);
}
md('');

md('## Template / content signals');
md(templatePaths.length ? `- ${templatePaths.length} paths match template-like names. Examples: ${templatePaths.slice(0, 15).map((n) => `\`${n}\``).join(', ')}` : '- No bundled template-like assets → templates are probably **remote** (check endpoints below).');
md('- JSON/zip structure peeks → `asset-schemas.md`');
md('');

md('## Bundled content (open these: apk-analysis.md §5)');
if (contentFiles.length) {
  md(`- ${contentFiles.length} app content files · ${kb(contentBytes)} · by type: ${top(contentExt, 12).map(([e, c]) => `${e}:${c}`).join(' ')}`);
  md(`- Largest: ${[...contentFiles].sort((a, b) => sizeOf(b) - sizeOf(a)).slice(0, 12).map((n) => `\`${n}\` (${kb(sizeOf(n))})`).join(', ')}`);
  if (rawContent.length) md(`- In res/raw (often a starter pack or catalogue): ${rawContent.slice(0, 15).map((n) => `\`${path.basename(n)}\``).join(', ')}`);
} else md('- None found outside SDK files → content is probably **remote** or server-driven (check endpoints below).');
md('- Full list with sizes → `content-files.txt`');
md('');

md('## Editor / engine / export signals');
(signals.length ? signals : ['(none detected)']).forEach((s) => md(`- ${s}`));
md('');

md('## Endpoints (hosts in code/resources)');
md(top(hostCount, 40).map(([h, c]) => `\`${h}\` (${c})`).join(' · ') || '—');
md('- Full list → `urls.txt` (look for template catalogues, CDNs, APIs, RSVP/web domains)');
md('');

md('## UI copy by theme (from resources)');
for (const [k, v] of Object.entries(byTheme)) md(`- **${k}:** ${v.length ? v.map((s) => `“${s.replace(/\s+/g, ' ')}”`).join(' · ') : '—'}`);
md(`- ${defaultStrings.length} default-language key/value pairs → \`strings.txt\` (keys like paywall_*, lesson_*, editor_* are gold) · ${uiStrings.length} unique text strings across the bundled languages → \`strings-all.txt\`${uiStrings.length < uniq(defaultStrings.map(([, v]) => v)).length ? ' (few translations bundled: language split APKs may be missing)' : ''}`);
md('');

const meta = byTag('meta-data').map((m) => `${m.attrs.name}=${m.attrs.value !== undefined ? m.attrs.value : m.attrs.resource || ''}`);
const providers = byTag('provider').map((p) => fq(p.attrs.name));
const services = byTag('service').map((s) => fq(s.attrs.name));
md('## Manifest extras');
md(`- Services: ${services.filter((s) => !isLib(s)).map((s) => s.replace(pkg + '.', '…')).join(', ') || '—'} (+${services.filter(isLib).length} library)`);
md(`- Providers: ${providers.map((s) => s.split('.').slice(-2).join('.')).join(', ') || '—'}`);
md(`- Meta-data: ${meta.slice(0, 30).join(' · ') || '—'}`);
md('');
if (notes.length) { md('## Scan notes'); notes.forEach((n) => md(`- ${n}`)); md(''); }
md('_Generated by app-blueprint/scripts/apk_scan.js — analysis only; do not reuse code, assets or copy._');

fs.writeFileSync(path.join(outDir, 'scan.md'), report.join('\n'));
fs.writeFileSync(path.join(outDir, 'strings.txt'), defaultStrings.map(([k, v]) => `${k} = ${v.replace(/\n/g, '\\n')}`).join('\n'));
fs.writeFileSync(path.join(outDir, 'strings-all.txt'), uiStrings.join('\n'));
fs.writeFileSync(path.join(outDir, 'urls.txt'), urls.join('\n'));
fs.writeFileSync(path.join(outDir, 'packages.txt'), top(pkgCount, 100000).map(([k, v]) => `${v}\t${k.replace(/\//g, '.')}`).join('\n'));
fs.writeFileSync(path.join(outDir, 'layouts.txt'), ['# layouts', ...layoutNames, '', '# navigation', ...navFiles, '', '# menus', ...menuFiles, '', '# res/font', ...fontRes, '', '# app activities', ...appActs.map((a) => a.name)].join('\n'));
fs.writeFileSync(path.join(outDir, 'asset-schemas.md'), schemaOut.join('\n'));
fs.writeFileSync(path.join(outDir, 'content-files.txt'), [...contentFiles].sort((a, b) => sizeOf(b) - sizeOf(a)).map((n) => `${sizeOf(n)}\t${n}`).join('\n'));
if (unity) fs.writeFileSync(path.join(outDir, 'unity-screens.txt'), ['# app screens (high confidence)', ...unity.strong, '', '# all screen-like names', ...unity.screens, '', '# presenters / view models / nav args', ...unity.nav].join('\n'));
console.log(`Scan written to ${outDir}\n  ${fw.join(' | ')} · ${appActs.length} app activities · ${libHits.length} known libraries · ${urls.length} URLs · ${uiStrings.length} strings`);
