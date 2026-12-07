---
name: app-blueprint
disable-model-invocation: true
description: "Manual only (/app-blueprint). New-app research kit: competitor teardown from Play links/APKs, app plan, screens, UI references, mocked-up directions and a Kotlin+Compose build plan in one HTML report."
---

# App Blueprint

**Goal:** one short, evidence-based HTML report. It answers:
- what the competitors do;
- what users love and hate;
- where we stand out;
- which screens we build and what they look like, mocked up from real references;
- how we code it (Kotlin + Compose).

**Paths:** relative to this skill's base directory. Read `references/lessons.md` first; it holds hard rules that override everything else. Read the other references only when you reach their step:

| File | Use at |
|---|---|
| `references/research-sources.md` | Steps 2 and 6: store data, Play review recipe, platform access table, UI sources, icons |
| `references/apk-analysis.md` | Step 2: scanner outputs, jadx, frameworks, bundled content (§5), template/editor signals |
| `references/compose-build-plan.md` | Step 8, including the capability check |
| `references/report-template.md` | Step 9: sections, length caps, mockup rules, consistency pass |
| `scripts/apk_scan.js` | `node scripts/apk_scan.js <apk/xapk/folder> <outDir>`: no Java needed |
| `scripts/fetch_icons.js` | `node scripts/fetch_icons.js report/icons.json solar:bold,ph:fill`: cached |
| `scripts/design_brief.js` | Step 7: `node scripts/design_brief.js "<product> <keywords>" --out report/design_brief.md`: `ui-ux-pro-max` design system without Python |
| `scripts/report_kit.js`, `assets/report-kit/example_build.js` | Step 9: report builder |

## Efficiency rules: save on mechanics, never on research
**Research depth is never cut.** That covers:
- the number of sources, reviews, references and screens;
- agent models and tool budgets;
- how far you dig into each app.

Credits are saved only by not wasting tokens on the mechanics below.

- **Research agents: full strength, run in parallel.**
  - Launch all subagents in ONE message, right after the kickoff, on the session's own model.
  - **No tool-call cap and no model downgrade.**
  - Every brief ends with: *"WebSearch/WebFetch only (not the built-in browser, no shell or curl; if a source is blocked, say so and move on). Use these sources first: App Store review pages per country (`apps.apple.com/{cc}/app/id{id}?see-all=reviews`, 10–14 countries), JustUseApp, RuStore, Trustpilot, the help-centre Zendesk API (`/api/v2/help_center/en-us/articles.json`), the app's official help/features site, the Apple lookup API, Screensdesign/Adapty, unitQ, AppGoblin. Dig until the questions are answered from several sources. Return facts + source URLs in compact bullets (no essay prose); include every finding; say how many reviews you read and where."*
- **Reviews: at least 80 per app.**
  - Take 40 most relevant + 20 1★ + 20 5★, plus *Newest* until no new themes appear.
  - Use off-store sources too: App Store, Reddit, Trustpilot.
  - Extract each as `stars|date|≤300 chars`.
  - Write the tagged counts and representative paraphrases to `reviews.md` per batch, so the raw text doesn't have to stay in context.
- **Read pages compactly (same content, fewer tokens).**
  - Use `find`, `get_page_text`, or one JS call that returns compact lines.
  - Batch browser steps with `browser_batch`.
  - Never screenshot to *read* text. Do screenshot to *look at* visuals (references, layouts) whenever the design needs it.
- **Files.**
  - Read `scan.md` fully. `grep` the big files (strings, urls, packages) by keyword instead of printing them whole; run as many greps as the research needs.
  - Don't re-read a file you just wrote.
- **jadx.**
  - Run it in the background, and use it fully when it lands: grep, then open the classes that answer the engine, format and flow questions.
  - Never block the rest of the work on it.
  - If it's still running at report time, mark those points *inferred*.
- **Design skills.**
  - Invoke them at step 7 only (mockups), not while researching. Invoke each once, then open their reference files and data whenever a design question needs them.
- **Report.**
  - Use the kit, so tokens go on content rather than on CSS and boilerplate.
  - Mock up **every key screen** in each direction, sharing screen functions across directions.
  - Build → one JS check (sections, clipped `.scr`) → one screenshot pass. Fix what the check shows; don't rebuild for no reason.
- **References:** at least 3–6 per key screen. Keep going while better shipped examples turn up.

## Preflight (silent; reuse what exists, never reinstall)
| Check | If missing |
|---|---|
| Design skills `ui-ux-pro-max`, `ui-styling`, `design` (session skill list, plain or `plugin:skill` names, or `~/.claude/skills/<name>`) | Kickoff "install" option. On yes, offer them via `SearchPlugins` → `SuggestPluginInstall`; meanwhile use the fallback principles in `research-sources.md`. |
| `node -v` | Ask the user to install Node LTS; otherwise analyse by hand. |
| Java + jadx (`java -version`, `jadx --version`, `~/tools/jdk-*`, `~/tools/jadx/bin`) | Kickoff "install" option. Use the portable, sha256-checked Adoptium JRE (see `apk-analysis.md`). |
| Python | Use `scripts/design_brief.js` (Node), which reads `ui-ux-pro-max`'s data the same way. Never ask to install Python. |
| **Pinterest login.** Open pinterest.com in your own pane tab; a "Log in" button or the "Welcome to Pinterest" dialog means logged out. | The Pinterest question below. Never skip it silently; never type credentials. |

## 0. Kickoff: ONE question round, then never stop
Work out what you can yourself (apps, packages, category, market). Then ask with `AskUserQuestion`:
- **Every question has `multiSelect: true`.** Combinations mean "do both":
  - several UI options → one direction each; **one UI option → one direction** (don't add more to reach a count);
  - several APKs → merged, the first one leading;
  - **several flow options → separate app versions**, one per ticked flow (e.g. "Version A · full flow" + "Version B · core flow"), not just the widest;
  - contradictory picks → the safer one, noted.
- **Always read the user's free-text answer.** It can pair options; e.g. "full flow with our own UI, core flow with the 80% match" means Version A = full flow + own UI and Version B = core flow + APK match. Pair each flow with its UI that way. If they don't say, pair them in order and state the pairing in the first progress line.
- **Max 4 questions per call.** If there are more, send a second call immediately; together they are still one round.

| Ask when | Question (recommended option first) |
|---|---|
| APKs uploaded | **Keep the APK's app flow?** Same full flow (every screen and step) / Core flow only / Free flow |
| APKs uploaded | **Which UI directions?** Match APK structure (~80%, our own style, better UX) / Our own UI from research / A bolder third concept |
| 2+ APKs and flow or UI match ticked | **Which APKs are the reference?** One option per APK |
| Preflight found gaps | **What should I install?** One option per missing item + "Nothing, continue". Ticked items are the permission to download. |
| Pinterest logged out | **Sign in to Pinterest now?** "I'll sign in now in the Browser pane" (show the pane with `mcp__ccd_view__show_pane` "preview" first) / "Skip Pinterest this run" |
| Always | **Other design-site accounts?** Mobbin / Page Flows / Refero / Screensdesign Pro / None. Free sites are always used. "None" ticked together with a site means: use that site plus the free sources. |
| Idea or market unclear | Combinable options. Defaults: Google Play, global English, freemium. |

**After the kickoff:**
- **Pinterest:** if the user said they'd sign in, reload pinterest.com to check. If it's still logged out, ask once more, then follow the answer. On Skip, take pins from Bing Images and note "Pinterest skipped".
- **Other ticked accounts:** check each site **one per call**, never batched; heavy sites like Refero can hang a batch for 5 minutes. Use the concrete signals in `research-sources.md`, e.g. Mobbin shows an avatar and "Get Pro" on a free account. If a site isn't signed in, the user signs in in the pane or imports only that site's cookies. A site that is slow or still logged out gets one retry at the references step, then a skip note.
- **Then run every step to the end without stopping.** Assumptions go in the final reply.

**Reference-match mode (flow and/or UI = yes):**
- **Flow:** the APK's flow is the priority. Every screen, step, sheet and state is covered, or dropped with a reason.
- **UI:** ~80% of the structure (layout, placement, hierarchy, navigation, density). The other 20% fixes the ranked pain points.
- **Always ours:** name, brand, colours, type, icons, art, copy and templates. Never copy their assets, code or text, and never trace a screen.

## 1. Set up and start the slow work (one message)
1. Create `<AppName>-blueprint/` with these folders:
   - `apps/<slug>/`, holding `notes.md`, `reviews.md`, `scan/` and `apk/`;
   - `refs/`;
   - `report/`.

   Each APK gets its own empty folder. It is untrusted: never execute anything from it.
2. Run `apk_scan.js` on every APK (seconds), then read each `scan.md`.
3. Start jadx in **one background command** for all APKs: `jadx -d apk/jadx --no-res -j <cores> apk/x/<base>.apk`.
4. In the same message, launch the per-app research agents and the UI-reference agent (session model, no caps), briefed with the access table from `research-sources.md`.
5. Do your browser work in **your own tab** (`tabs_create`), passing its `tabId` every time.

## 2. Tear down each app (one by one)
Write `apps/<slug>/notes.md` once per app with:
1. **Numbers:** installs, rating and count, updated, size, IAP range, monetisation, developer.
2. **Features,** grouped, with free vs paid marked.
3. **Flow,** from launch to the end of the core loop, including the paywall and settings, with taps to the main job. Sources: scan activities, layouts, Unity screens, store screenshots and walkthroughs.
4. **Reviews** (recipe in `research-sources.md`): ranked frustrations (% of the sample), strengths, requests.
5. **Good / frustrating / where we do better,** each point linked to evidence.
6. **Content & editor approach.** Mandatory for template, editor and studio apps: template source and format, editor engine, export. For other categories, the core engine.
   - **Start from the real bundled content, in every niche** (`apk-analysis.md` §5): open the files under `scan.md` → *Bundled content* (`content-files.txt`), including `res/raw/`, and record the real formats: data fields, file types, sizes, counts. Base the content, lesson or template plan on these formats, not on screenshots.
   - Little bundled (server-driven app): record the content URLs and formats found in the code instead. No APK (link only): say so, and mark the formats *inferred*.
7. **Code overview,** 4–8 lines: framework, key SDKs, backend and endpoints, and *how* the main features work. Mark each point *verified* or *inferred*.

## 3. Synthesis
- Feature matrix.
- Pain-point heatmap.
- What the winners all do, and what fails again and again.
- **Opportunities O1…On,** ranked by frequency × severity × feasibility.
- A one-line stand-out angle.

## 4. Plan
- Positioning, target users and core promise.
- Features as MVP / v1.1 / Later. Each one cites an O-ID or is a table stake.
- Monetisation and paywall placement, chosen to avoid what users hate in the competitors.

## 5. Screens
- **Screen anatomy from code (no emulator).** For every screen of the reference APKs, list what is on it, using:
  - its activity, fragment or Unity screen name;
  - its layout XML (`res/layout`, `res/navigation`, `res/menu`);
  - its string keys, grepped by the screen's topic (e.g. settings → `autoClean`, `autoConversion`, `autoLock`, `about_*`);
  - its DTO/model keys.

  Store screenshots are only for confirming the layout.
- **Inventory:** screen, purpose, components, states, from → to.
- **Flow map** as an inline SVG.
- Reference mode adds a **mapping table** (ref screen → ours → kept → improved → O-ID) and a coverage line.

## 6. Per screen: two separate tracks, "what to add" and "how it looks"
No design skills here: this step only researches. `ui-ux-pro-max` and the other design skills run at step 7, when the mockups are made.

**Track 1: what to add (features and content), from similar apps.** For every key screen, build a **feature checklist**:
- **Sources:**
  - the screen anatomy of the reference APKs (step 5);
  - the competitors' and same-category apps' versions of that screen, from their code, help centres, store screenshots and walkthroughs;
  - user requests in reviews.
- **For each item:** name it, say who has it, and mark it **must-have** (everyone has it, or users ask for it), **differentiator** (fixes a pain point; give the O-ID) or **skip** (with a reason).
- **Example, Settings:** latency test (BandLab), storage auto-clean + MP3 auto-conversion + keep screen awake (Groovepad), haptics and sound toggles (BMP), privacy/consent, restore purchases, backup and kid mode (ours).

**Track 2: how it looks (design), from any app in any niche.**
- **Plan the keywords before searching (never search the screen's name).** For each screen, write in `report/keyword_plan.js`:
  1. **Anatomy:** what is on it, taken from the track-1 checklist (e.g. lesson = Listen → Play, cue ring on the next pad, timeline, tempo slider).
  2. **Pattern:** the UI pattern that decides the look, and the shipped apps that own it (lesson → "practice with note cues + tempo", owned by Duolingo Music, Melodics, Simply Piano).
  3. **2–3 keywords per site**, written for how that site indexes:
     - **Mobbin:** shipped app name + screen ("Duolingo music", "SoundCloud library", "CapCut add sound", "trial reminder timeline"). First check that Mobbin has the app (apps search). If none matches, write "—" and skip it, rather than searching a generic word.
     - **Pinterest:** pattern + "ui", plus the real-world object or genre ("launchpad app ui", "rhythm game result screen", "storage usage settings ui"). Avoid ambiguous words: "level select" returns game levels, not skill level.
     - **Dribbble:** a hyphenated tag with a **domain word** ("drum-pad", "xy-pad", "audio-effects-plugin", "duolingo-path"). Bare words drift into other industries: "launchpad" → crypto, "sound-pack" → icon sets, "choose-level" → booking.
  4. Show each screen's anatomy, pattern and keywords in the report card, so the reader can see why the references were chosen.
- **What to pick:** any design that fits our app's direction and the screen's feature checklist, whatever its niche. A fitness app's settings or a finance app's paywall is fine if it works for us.
- **When the flow and UX come from the APK** (reference mode), the structure is already fixed, so go straight to design references for each screen's look.
- **No popularity proof needed.** Don't collect likes, views or ratings for design references. Record **why it fits**.
- **Where to search:** follow the **access table**.
  - Yourself, in your tab: Dribbble, Behance, Bing Images, Pinterest (if signed in), and the user's account sites (Mobbin, Screensdesign Pro…).
  - The UI-reference agent: Google search (WebSearch), the App Store lookup API (`screenshotUrls`), Screensdesign, Adapty, Figma Community.
  - Never solve CAPTCHAs; for Google Images, use Bing.
- **How many:** 4–8 design references per key screen.
- **Record each** in `refs/references.md` as `| key | screen | app | source | image | fit | take |`, where **fit** is one line on why it suits our screen.

**Then:**
1. Write 5–6 evidence rules (NN/g, Material 3, Laws of UX, review data).
2. Per screen, name its final base: the checklist from track 1 + the design references from track 2.
3. Apply the anti-robotic checklist.

## 7. Directions: design like a senior designer, with `ui-ux-pro-max`
This is where the design skills run, right before any mockup is drawn. Follow `ui-ux-pro-max`'s own workflow; its data and rules decide the visual system, and the research decides the content and structure.

1. **Invoke `ui-ux-pro-max`** with the Skill tool and follow its instructions for this step. Load `ui-styling` or `design` only when a direction needs component code or brand work; they add a lot of context.
2. **Analyse (its step 1):** product type, audience and context, style keywords, stack = `jetpack-compose`.
3. **Design system (its step 2), one per direction:**
   - With Python: `python <ui-ux-pro-max>/scripts/search.py "<product type> <2–4 keywords>" --design-system -p "<App>"`, plus dials (`--variance`, `--motion`, `--density`) to make the directions really differ.
   - Without Python: `node scripts/design_brief.js "<product type> <2–4 keywords>" --out report/design_brief.md`. It reads the same data: product row, reasoning, palette, styles, type pairs, motion, UX, app-interface and Compose rules, and the pre-delivery checklist.
   - **Check the match** (section 1 of the brief). If it is off-topic, retry once with a narrower query, or force the right row with `--product <No>`. Never present a fallback as a database match.
4. **Build each direction from the brief:**
   - Name, idea, palette, type pair and ONE icon family (Lucide, Hugeicons, Solar, Phosphor or Material Symbols; 3D from Fluent Emoji 3D or IconScout via `search_assets` with `asset: "3d"`).
   - Keep the brief's colour roles (background, surface, primary, on-primary, muted, border, destructive). Change hues only for the brand, then recheck contrast.
   - Use its style effects, motion timing and anti-patterns. Write a **design decisions** table: brief says → we do → why (brand, reference-match 80%, O-ID).
5. **Focused lookups (its step 3)** for each screen's hard parts, e.g. pads = touch targets, pressed feedback, latency cue; paywall = close visibility, plan clarity. Use `search.py "<concern>" --domain ux`, or grep `ux-guidelines.csv` / `app-interface.csv`.
6. **Mock up every key screen** with real content, following `references/quick-reference.md` §1–§3 and `references/pro-rules.md` of `ui-ux-pro-max`:
   - every text pair ≥ 4.5:1;
   - touch targets ≥ 48dp, with 8dp+ gaps;
   - SVG icons from one family, no emoji as icons;
   - pressed, disabled, loading and empty states;
   - safe areas;
   - a 4/8dp spacing rhythm;
   - bottom nav ≤ 5 items;
   - semantic tokens, never hard-coded per-screen colours.
7. **Pre-delivery checklist (its "Before Delivering App UI"):** build, then run `assets/report-kit/mockup_audit.js` in the report page; it measures contrast, text size, 48dp targets (with `::after` hit areas), 8dp gaps, icon contrast, dividers and the 4dp grid on every phone. Then look at every screen in screenshots for what numbers miss (squeezed chips, run-together text, missing close, empty space). Use the kit's states (`.is-pressed`, `.is-disabled`, `.btn.loading`, `.skel`, `.empty-st`), `kit.icbtn()` for icon-only controls and `.switch` for on/off rows. Run `pro-rules.md`'s checklist on every direction, and add a states board per direction. Fix what fails before the report. Put a short pass/fixed table per direction in the report.
8. **Stack rules (its step 4):** the brief's `jetpack-compose` rules go into the build plan (step 8).
9. **Recommendation:** pick one direction, say what to borrow and what to leave out, plus two risks.
10. **Design-system starter** for the chosen direction, built from the brief: tokens light and dark, type scale, spacing, radius, motion tokens, icons, core components.

## 8. Build plan (Kotlin + Compose)
Following `compose-build-plan.md`:
- stack table and modules;
- data model and engine;
- a "competitor technique → ours" table;
- **capability check** (`compose-build-plan.md` → *Capability check*): for every planned feature, list the capabilities, permissions, libraries and limits it depends on, and confirm the build plan includes each one. Anything missing is a blocker: add it to the plan (or move the feature) before the report;
- phases;
- at most 3 decisions for the user.

## 9. Report
1. Fetch the icons: `node <skill>/scripts/fetch_icons.js report/icons.json <famA:style>,<famB:style>`.
2. Copy `assets/report-kit/example_build.js` to `report/build.js`. Set its kit path to `<skill base dir>/scripts/report_kit.js`, then fill it with the kit helpers: `section`, `appCard`, `featureMatrix`, `heatmap`, `opp`, `perScreen` (the per-screen base: checklists in `report/screens_data.js`, design refs in `report/design_refs.js`, and `report/keyword_plan.js` as its 5th argument so each card shows the anatomy, pattern and keywords), `references`, `direction`, `theme`, `phone`, `bnav`, `chips`, `plan`, `sheet`, `modal`.
3. Build `report/<App>-blueprint.html` and copy it to the folder root.
4. Check it:
   - **consistency pass first** (`report-template.md` → *Consistency pass*): compare the feature matrix, plan table, mockups, paywall copy, navigation, recommendation and decisions. Fix every mismatch (prices, counts, free vs paid, release phase, tab names, leftover direction or version labels) in the build data, so every section says the same thing, then rebuild once;
   - one JS call: all sections present, 0 clipped `.scr`, 0 "image unavailable" cards, and no sideways scroll at phone width (~375px);
   - the step-7 pre-delivery checklist is in the report for every direction, with nothing left failing;
   - one screenshot pass.

   An offline snapshot without remote images or fonts is fine.
5. Send the file. Reply in 5–8 lines: the verdict, the top 3 opportunities, the recommended direction, the decisions needed, and the assumptions.
6. When the user corrects something, add the lesson to `references/lessons.md`.

## Hard rules
- **Evidence:** every competitor claim is sourced or marked *inferred*, and review counts are the real sample sizes.
- **Reviews:** paraphrase them; quote at most a few words.
- **APKs:** analysis only. Never download APKs from mirror sites; ask the user to upload them.
- **Passwords:** never type them or ask for them. The user signs in themselves.
- **Report length:** short. It is a decision tool.
