# Taking an APK apart

The goal is to learn the **flow, features, content system, editor approach and tech stack**. This is for analysis only: never reuse their code, templates, art, fonts or text.

## 1. Prepare
1. Copy each file into its own new empty folder: `apps/<slug>/apk/`. Treat it as untrusted. Never execute anything inside it, and always pass paths as arguments.
2. Bundles: `.xapk`, `.apks` and `.apkm` are zips of split APKs. The scanner handles them. For jadx, unzip the bundle and run it on `base.apk`. The `split_config.*` files hold only resources, ABIs and densities.

## 2. Quick scan (always; no Java needed)
```bash
node "<skill-dir>/scripts/apk_scan.js" "apps/<slug>/apk/<file>.apk" "apps/<slug>/scan"
```
It writes:
- `scan.md`: framework, manifest summary (package, SDKs, permissions, activities = screens, deep links, services, meta-data), library census by category, native libs, asset census, template/editor signals, endpoints.
- `strings.txt`: the default-language strings as `key = value`, decoded from `resources.arsc`. Keys like `paywall_*`, `template_*` and `editor_*` show the features, onboarding, paywall copy and premium perks. `strings-all.txt` has every language.
- `urls.txt`: URLs found in code and resources (CDNs, template APIs, config).
- `packages.txt`: class count per package.
- `layouts.txt`: layout, navigation, menu and font resource names.
- `asset-schemas.md`: the top-level structure of sample JSON and zip assets (a template-format peek). `res/raw/` zips and JSON are peeked first.
- `content-files.txt`: every app content file in `assets/` and `res/raw/` (size + path, largest first), without SDK/ad files. `scan.md` → *Bundled content* summarises it. This is the starting list for §5.
- `unity-screens.txt` (Unity apps only): the screen, presenter and nav-arg class names read from `global-metadata.dat`. **High-confidence screens** are those that also have a Presenter or NavArgs class.

**Screens:**
- `scan.md` lists app activities separately from SDK and ad activities (consent, mraid, ad networks, Zendesk…).
- It also names the app's **code families**: the first two package segments, e.g. `com.bandlab.*`, or `com.easybrain.*` + `com.agminstruments.*`. Use those prefixes to browse the jadx sources.
- Seasonal or alternate launcher-icon aliases are folded into one line.

Read `scan.md` first, then grep `strings.txt` and `urls.txt` for the category's words (template, invitation, rsvp, premium, watermark, export, font, sticker…).

## 3. Deep scan with jadx (start it right after the kickoff, in the background)
- **Reuse what exists:** check `jadx --version` / `java -version`, then `~/tools/jadx/bin/jadx(.bat)` and `~/tools/jdk-*/bin/java`. If found, set `JAVA_HOME` to that JDK and don't reinstall.
- **Install, only if the user ticked it at kickoff.** Use no-admin, verified downloads:
  - **Java 21 portable** (no admin, no UAC prompt): download `https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jre/hotspot/normal/eclipse?project=jdk` → `jre21.zip`. Verify its sha256 against `api.adoptium.net/v3/assets/latest/21/hotspot?architecture=x64&image_type=jre&os=windows&vendor=eclipse` (the `.zip` package checksum), then unzip it to `~/tools/`.
    - Avoid `winget`: it can sit waiting on a hidden admin prompt.
    - macOS: `brew install --cask temurin`.
  - **jadx:** get the latest `jadx-<version>.zip` (not the gui one) from `api.github.com/repos/skylot/jadx/releases/latest`. Check the asset's `digest` (sha256), then unzip it to `~/tools/jadx`. macOS: `brew install jadx`.
- **Run all APKs in one background command.** The scanner already decodes resources, so use `--no-res`:
  ```bash
  export JAVA_HOME=~/tools/jdk-21*-jre; jadx -d "apps/<slug>/apk/jadx" --no-res -j 8 --show-bad-code "apps/<slug>/apk/x/base.apk"
  ```
  - Unzip the base APK out of an `.xapk` first: `unzip -o app.xapk '<package>.apk' -d x`.
  - Output goes to `sources/`.
  - A 90k-class app takes 20+ minutes. Don't wait on it; fold its findings in when it lands, otherwise keep the points marked *inferred*.
- **What to read, in order:**
  1. `resources/AndroidManifest.xml`: launcher activity, every activity/alias, intent filters and deep links, permissions, providers, `meta-data` (AdMob app ID, Firebase, Facebook).
  2. `res/navigation/*.xml`: the nav graph, which is the flow itself (destinations and actions). `res/layout/*.xml`: the screen structures, with names that map to activities and fragments. `res/menu/*.xml`: bottom navigation tabs.
  3. `res/values/strings.xml`: all the copy. `values-*/` shows which languages are supported.
  4. `assets/`: templates, fonts, Lottie animations, stickers, frames, backgrounds, default config, HTML/JS editors.
  5. `sources/<app package>/`: grep for `template|editor|sticker|layer|canvas|export|watermark|premium|rsvp|font|remoteconfig|firebase|retrofit|baseUrl|https://`. Obfuscated names (`a.b.c`) are normal. Rely on strings, resource IDs, library classes (usually not obfuscated) and URLs.
- **Compose apps** have few layouts. Route strings (`"editor/{id}"`), `@Composable` names that survived obfuscation, and string resources show the screens.

**Reading jadx output fast (Windows especially):**
- Never grep, `find` or count files over the whole `sources/` tree. On Windows it can take minutes (a file count hung for 2+ minutes on 52K files). Go into one app package folder (e.g. `sources/com/<vendor>/<app>/`) and grep there.
- Logic that lives outside Java (Pure Data patches, Unity IL2CPP, native libraries) won't show in jadx: say so and mark those points *inferred* (e.g. Groovepad's lesson timing windows).
- First `ls` the app family's package (from `scan.md`) to find folders like `storage/dto`, `model`, `soundengine`, `editor`, `api`.
- Then pull only the JSON keys from those model classes: `grep -ohE '"[a-zA-Z_]{2,40}"' <dto>/*.java | sort -u`. That gives the real data format (e.g. Groovepad lesson = `{id,name,orderBy,version,pads[{tap}]}`) even when field names are obfuscated.
- Run long greps in the background.

## 4. Framework detection

| Marker | Framework | How to go deeper |
|---|---|---|
| `classes*.dex` with the app's package and `androidx/compose/` | Native Kotlin + Compose | jadx sources and strings |
| `classes*.dex` plus many `res/layout` files | Native Views (Java/Kotlin) | layouts, navigation, jadx |
| `lib/*/libflutter.so` + `libapp.so`, `assets/flutter_assets/` | Flutter (Dart AOT, can't be decompiled to source) | `flutter_assets/` (AssetManifest, fonts, images, JSON); the scanner lists the Dart `package:` names in `libapp.so`, which give the stack (state management, editor and export packages) |
| `assets/index.android.bundle` (+ `libhermes.so`) | React Native | Plain JS: readable, grep it. Hermes bytecode (magic `c6 1f bc 03`) needs hermes-dec. |
| `lib/*/libunity.so` + `libil2cpp.so`, `assets/bin/Data/` | Unity (il2cpp) | Android resources hold almost nothing. The scanner reads `global-metadata.dat` for screens (`*Screen`, `*Presenter`, `*NavArgs`), URLs and the Unity version. Audio usually runs in a separate native `.so` (check `lib/` names). |
| `lib/*/libpd*.so`, `org/puredata` classes | Pure Data (libpd) audio engine | Sound logic in `.pd` patches inside asset or pack zips |
| `assets/www/` or `assets/public/` + `index.html` | Cordova / Ionic / Capacitor | Read the HTML/JS |
| `assemblies/*.dll`, `libmonodroid.so` | Xamarin / .NET MAUI | ILSpy on the dlls |

## 5. Content and template system: what to find out

### Read the bundled content first (every niche)
The asset census and schema peeks are only pointers. Open the real files the app ships and write down their formats, because the plan's content model, lessons, templates and engine all depend on them.
1. **Start from** `scan.md` → *Bundled content* and `content-files.txt`. Unzip each content zip into `apps/<slug>/apk/content/` (untrusted: read only, never execute) and open one sample of each kind.
2. **Record in `notes.md`** for each content type: the data fields (with one real example), file type and codec, size per item, count, and whether it works offline.
3. **Where content hides, by framework:**

   | Framework | Look in |
   |---|---|
   | Native (Views / Compose) | `assets/`, **`res/raw/`** (starter packs and catalogues often sit here), Room seed DBs in `assets/databases/` |
   | Flutter | `assets/flutter_assets/` (+ `AssetManifest.json`) |
   | React Native | `assets/index.android.bundle` (inline JSON and asset maps) and `assets/` |
   | Unity | `assets/bin/Data/` (`data.unity3d`, `*.resource`, `StreamingAssets/`), loose files in `assets/`, and `global-metadata.dat` for content class names (`*Catalog*`, `*Content*`, `*Json`) |
   | Web (Cordova/Capacitor) | `assets/www/` or `assets/public/` |
4. **Little bundled (server-driven app):** take the content format from the code instead: DTO JSON keys (jadx, §3), catalogue and CDN URLs in `urls.txt`, and Remote Config defaults. Mark it *from code*.
5. **No APK (link only):** say so in the report, and mark every content format *inferred* (from screenshots, store text, help centre and reviews).

**What it finds, by niche (examples):**

| Niche | Typical bundled content | What to record |
|---|---|---|
| Invitation / card maker | Template JSON, backgrounds, stickers, fonts | Layer model, coordinate system, text slots and fields, font licences |
| Photo / video editor | LUTs, filters, Lottie or video templates, ML models | Filter format, template timing, model size |
| Quiz / learning / kids | Question banks, level files, audio prompts | Schema, difficulty model, count per level |
| Finance / utility | Category lists, currency or bank data, seed DB | Fields, update method (bundled vs remote) |
| Music / beat maker | Sound packs, catalogue, lessons, engine patches | Pack format, sample format and size, lesson format |

**Example (Groovepad, 2026-12):** `res/raw/i0.zip` is the free starter pack (48 FLAC, 19.6 MB), so the first jam works offline. `res/raw/presets_config_v2.zip` is the catalogue, where each pack is `{id, bpm, loopLength, premium, pads[48], lessons[10]}`. Its lessons are grid steps, not millisecond times: `{"pads":{"17":[{"tap":8}]}}` means "start pad 17 at step 8". Missing that in v3 led to a wrong lesson-scoring plan.

### Source, format and approach
- **Source.** Bundled (`assets/templates/**`, `assets/*.zip`) or remote? For remote, look for URLs to S3, CloudFront, `firebasestorage.googleapis.com`, `storage.googleapis.com`, a custom `/api/…/templates` or a JSON catalogue. Check whether thumbnails and full templates are separate, how they're cached, and whether it works offline.
- **Format.** Open one template JSON (`asset-schemas.md` shows the keys):
  - canvas size or ratio;
  - background (image, colour or gradient);
  - `layers` / `elements` / `objects` with a `type` (text, image, sticker, shape, frame);
  - position: absolute px or normalised 0–1;
  - rotation, z-order, opacity;
  - text style (font, size, colour, alignment, spacing, shadow, curve);
  - flags: editable, locked, placeholder ("Bride's name"), premium;
  - category and tags.
- **Approach**, named in one of three ways:
  - (a) **Fully layered and editable**: JSON layers rendered natively.
  - (b) **Flat artwork plus editable text boxes**: a background image with a few text fields. Common, cheap, and limited.
  - (c) **Web canvas**: an HTML editor in a WebView, using fabric.js / Konva / a custom script in `assets/`.

## 6. Editor ("studio") engine: signals
- **Custom Canvas View**: `onDraw` + `Matrix` + `ScaleGestureDetector` / rotation detector + `onTouchEvent`. Libraries: StickerView (`com/xiaopo/flying/sticker`), PhotoEditor (`ja/burhanrashid52/photoeditor`).
- **Stacked Views**: each layer is a View inside a `FrameLayout`, moved with translation, scale and rotation.
- **WebView editor**: `WebView` + `evaluateJavascript` / `addJavascriptInterface` + JS in `assets/`.
- **Compose**: `Canvas`, `graphicsLayer`, `detectTransformGestures`, `TextMeasurer`.
- **Tools**: crop (uCrop, Android-Image-Cropper / CanHub), filters (GPUImage), colour picker (ColorPickerView, AmbilWarna), background removal (ML Kit segmentation / TFLite), fonts (bundled `assets/fonts` vs downloaded on demand).
- **Undo/redo**: a command or history stack. Search for `undo` / `redo` strings.
- **Export**:
  - image: `Bitmap.createBitmap` + `Canvas` → PNG/JPG;
  - PDF: `PdfDocument`, iText or PDFBox;
  - video: FFmpegKit or MediaCodec / Media3 Transformer;
  - share: FileProvider + share intent;
  - watermark: a string or drawable named watermark.
- **Extras**: RSVP or web link (deep links, Firebase Dynamic Links / Branch, web domains in `urls.txt`), QR codes (ZXing), calendar insert.

## 7. Library cheat sheet (by category)
- **Ads**: AdMob `com/google/android/gms/ads`, AppLovin `com/applovin`, Meta `com/facebook/ads`, Unity `com/unity3d/ads`, ironSource `com/ironsource`, Pangle `com/bytedance/sdk/openadsdk`, Mintegral `com/mbridge`, Vungle/Liftoff `com/vungle`, InMobi `com/inmobi`. Consent: UMP `com/google/android/ump`.
- **Billing**: Play Billing `com/android/billingclient`, RevenueCat `com/revenuecat`, Adapty `com/adapty`, Qonversion `com/qonversion`, Superwall `com/superwall`, Apphud `com/apphud`.
- **Backend and analytics**: Firebase `com/google/firebase/*` (analytics, crashlytics, remoteconfig, firestore, storage, auth, messaging), AppsFlyer, Adjust, Branch, OneSignal, Amplitude, Mixpanel, Sentry.
- **Network and data**: Retrofit, OkHttp, Ktor, Gson, Moshi, kotlinx.serialization, Room, Realm, DataStore.
- **DI and architecture**: Hilt/Dagger, Koin, RxJava, coroutines, EventBus.
- **Media**: Glide, Coil, Picasso, Fresco, Lottie, Rive, ExoPlayer/Media3, CameraX, ML Kit, TFLite, FFmpegKit, AndroidSVG, ZXing.

The scanner maps these automatically. Report only what matters for the plan.

## 8. Seeing the screens: from the code, no emulator
Every screen's content is in the APK:
- **Screen list:** activities in `scan.md`, Unity screens in `unity-screens.txt`, fragments and destinations in `res/navigation`.
- **Layout:** `res/layout/<screen>.xml` from jadx resources or `layouts.txt` names (e.g. Groovepad `activity_simple_settings`, `screen_preset_popup`, `fx_pointer`).
- **What's on it:** grep `strings.txt` by the screen's topic. For example, Groovepad settings = `autoClean`, `autoConversion`, `autoLock`, `saveToExternalMemory`, `about_*`.
- **Data behind it:** DTO JSON keys (see "Reading jadx output fast").

Use store screenshots only to confirm the visual layout. An emulator isn't needed.
