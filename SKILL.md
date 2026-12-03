---
name: app-blueprint
disable-model-invocation: true
description: "App Blueprint: research-to-plan kit for a NEW app. Tears down competitor apps one by one from Play/App Store links and/or uploaded APKs (features, reviews, pain points, strengths, opportunities, content/template and editor approach, code and SDK overview), plans our app, finalises screens and flow, researches real UI references (Dribbble, Behance, Pinterest, Bing Images, App Store screenshots, Screensdesign, plus the user's Mobbin/Page Flows/Refero accounts), and delivers ONE HTML report: short app reports, 2-3 mocked-up UI directions, a recommendation and a Kotlin + Jetpack Compose build plan. Asks one multi-select question round first (flow/UI match to APKs, installs, logins), reuses installed skills and tools. Manual only: runs when the user types /app-blueprint."
---

# App Blueprint — competitor teardown → app plan → screens → UI references → directions → build plan

Goal: before a new app is designed or coded, give the user **one solid, short, evidence-based HTML report** that answers: what do the competitors do, what do users love and hate, where can we stand out, exactly which screens we build, what they look like (mocked up, from real references), and how we code it.

Read first: `references/lessons.md` (hard rules from past runs). Then use the other references when you reach their step:
- `references/research-sources.md` — where to get store data, reviews, SDK lists, UI references, UX evidence, icons.
- `references/apk-analysis.md` — how to take an APK apart (scanner, jadx, framework detection, template/editor detection).
- `references/compose-build-plan.md` — default Kotlin + Compose stack and the template/editor engine blueprint.
- `references/report-template.md` — the HTML report's sections, length limits and mockup rules.
- `scripts/apk_scan.js` — Node scanner, no Java needed: `node scripts/apk_scan.js <app.apk|.xapk|.apks|folder> <outDir>`. Splits app screens from SDK screens, groups the app's code families, and reads Unity screen lists automatically.
- `scripts/fetch_icons.js` — real icon SVGs (Lucide, Hugeicons, Solar, Phosphor, Material Symbols) + Fluent Emoji 3D URLs, cached in `assets/icon-cache/`.
- `scripts/report_kit.js` + `assets/report-kit/` — the reusable report builder (CSS, phone frames, components, themes, tables, references gallery, page shell). Start from `assets/report-kit/example_build.js`.

## Preflight (before the kickoff questions; silent, takes seconds)

Check what is already available and **reuse it — never reinstall what exists**:

| Check | How | If present | If missing |
|---|---|---|---|
| Design skills `ui-ux-pro-max`, `ui-styling`, `design` | the session's skill list (plain or plugin names such as `ui-ux-pro-max:ui-ux-pro-max`), or `~/.claude/skills/<name>/SKILL.md` | use it in step 6 | add to the kickoff "install" question; on a yes, find it with `SearchPlugins` and offer it with `SuggestPluginInstall` (the user installs it); meanwhile use the fallback principles in `research-sources.md` |
| Node | `node -v` | needed for scanner, icons, report | ask the user to install Node LTS (nodejs.org); without it, do the analysis by hand |
| Java + jadx | `java -version`, `jadx --version`, also `~/tools/jdk-*/bin/java` and `~/tools/jadx/bin/jadx(.bat)` | use them (set `JAVA_HOME` to the `~/tools` JRE if that's the one found) | add to the kickoff "install" question |
| Python | `python --version` / `python3 --version` (on Windows the Store alias doesn't count) | `ui-ux-pro-max` search script can run | read `ui-ux-pro-max/data/*.csv` directly instead; don't ask to install Python just for this |
| Android SDK / adb | `adb version`, also `%LOCALAPPDATA%/Android/Sdk/platform-tools/adb.exe` | offer real-screen capture from an emulator (step 2) | skip; use store screenshots and walkthroughs |
| Icon cache | `assets/icon-cache/*.json` | fetch_icons reuses it | fetched on first use |
| **Pinterest login (always checked)** | open `https://www.pinterest.com/` in your own browser-pane tab. **Logged out** = a "Welcome to Pinterest" login dialog, or "Log in" / "Sign up" buttons in the header. | use Pinterest search in step 6 | add the **Pinterest login question** to the kickoff round (below). Never skip Pinterest silently, and never type the credentials yourself. |

## 0. Inputs and the ONE kickoff question round

The user gives some of: Play Store / App Store links, APK files (.apk/.xapk/.apks/.apkm), an app idea, reference HTML/screens, notes. Work out everything you can yourself (app names, packages, category, market), then ask **one** `AskUserQuestion` round — max 4 questions, only what changes the work.

**Every question is multi-select (`multiSelect: true`)** — the user wants to tick more than one option. Write options that can be combined, and treat a combination as "do both":
- Several UI options ticked → deliver one direction per ticked option (e.g. "Match the APK" + "Our own UI" = two directions, one of each).
- Several APKs ticked as reference → merge the ticked ones, the first one leading.
- Several flow options ticked → keep the widest one (full flow beats core flow) and note it.
- Contradictory picks (e.g. "Install jadx" + "Skip") → take the safer one (skip installs), say so in the first progress line, and go on.

| Ask when | Question (recommended option first; all multi-select) |
|---|---|
| APK(s) uploaded | **Keep the same app flow as the uploaded APK(s)?** — Same full flow, every screen and step (Recommended) / Core flow only / Free flow from research |
| APK(s) uploaded | **Which UI directions do you want?** — Match the APK structure (~80%, our own style, better UX) / Our own UI from the research / A third, bolder concept |
| 2+ APKs and flow or UI match ticked | **Which APKs are the reference?** — one option per APK (tick several to merge them) |
| Preflight found something missing | **These are missing. What should I install?** — one option per missing item, e.g. "jadx + portable Java 21 (Adoptium, no admin)", "ui-ux-pro-max skill", "design skill" — plus "Nothing, continue without". Ticked items are the user's permission for those downloads. Already-installed items are never listed. |
| Pinterest is logged out (preflight) | **Pinterest isn't signed in, and without a login it shows only a few thumbnails. Sign in now?** — "I'll sign in now in the Browser pane (Pinterest is open there)" (Recommended) / "Skip Pinterest for this run". Show the pane with `mcp__ccd_view__show_pane` (pane "preview") before asking. |
| Always | **Which other design-reference accounts do you have? (I'll use them in the built-in browser; you sign in yourself, I never type passwords)** — Mobbin / Page Flows / Refero / Screensdesign / None — free sites only. (Dribbble and Behance work without an account; Pinterest has its own question.) Free sites are always used too (see `research-sources.md`). |
| Idea, working name or market unclear | Ask, with combinable options (e.g. markets: Global English / US / India / MENA). Defaults if not asked: Google Play, global English, freemium, Kotlin + Compose. |

`AskUserQuestion` takes at most 4 questions per call. If more are needed, send a second call right after the first, before any work starts; together they are still the one kickoff round.
**Pinterest after the kickoff:**
- If the user chose "sign in now", check the login state again: reload pinterest.com in your tab and look for the header "Log in" button.
  - Signed in: use Pinterest search in step 6.
  - Still logged out: ask once more with the same two options, then go on with what they choose.
- If they chose Skip (or ticked both answers, which counts as the safer choice), skip Pinterest search, take pins from Bing Images, and note "Pinterest skipped (not signed in)" in the assumptions.

For each other account the user ticks: open that site in the built-in browser. If the user isn't signed in yet, ask them to sign in in the browser pane, or to import only that site's cookies from their own browser if the pane offers it. Then use it alongside the free sources. A site the user can't sign in to is skipped with a note; the run doesn't stop.

Never ask what you can determine or what is fixed here (stack = Kotlin + Compose, output = one HTML report, sources, section order).
**After this round, do not stop.** Run every step to the finished report. List any assumptions at the end of the final reply.

### Reference-match mode (APK flow and/or UI = yes)
- **Flow = yes:** the reference APK's flow is the top priority. Every screen, step, sheet, dialog and state of its flow is covered in our screen list, or dropped explicitly with a reason. Order and navigation model stay the same unless a ranked pain point says otherwise.
- **UI = yes:** match ~80% of the **structure** (screen layout, component placement, hierarchy, navigation, information density) so its users feel at home. The remaining ~20% is where we win: fix its review pain points, cut steps, clearer hierarchy, better states, accessibility.
- **Always ours:** name, brand, colours, typography, icons, illustrations, copy, templates and artwork. Never copy their assets, text, templates, code or logo, and never pixel-trace a screen. It's a better version of the same flow, not a clone.
- Deliver a **mapping table** (step 5): reference screen → our screen → kept → improved (with the pain point it fixes).

## 1. Set up the work folder

In the working directory create `<AppName>-blueprint/` with:
- `apps/<app-slug>/`: `notes.md` (every point noted while researching), `reviews.md` (sampled reviews with tags), `scan/` (scanner output), `apk/` (the APK copy and the jadx output).
- `refs/` for the reference library notes, and `report/` for the final HTML.

Each APK goes into **its own new empty folder**. Treat it as untrusted data: never run anything from inside it. Pass paths as arguments.

**Start the slow work first, in the background, right after the kickoff:**
1. Run `apk_scan.js` on every APK. It takes seconds, so read the `scan.md` files at once.
2. Start jadx for all APKs in **one background command**: `jadx -d apk/jadx --no-res -j <cores> <base.apk>`. The scanner already decodes resources, so `--no-res` saves time. A 90k-class app takes 20+ minutes. Never block the report on it: use its sources when they land, and mark points as *inferred* until then.
3. Launch the research subagents (step 2) and the UI-reference subagent (step 6) in the same message, so they run while you do the store pages.

## 2. Tear down each app, one by one, deeply

Do the store pages, reviews and APK yourself, app by app. Work in **your own browser tab**: call `tabs_create` first, and pass its `tabId` on every call. For broad off-store research (Reddit, YouTube walkthroughs, AppBrain, Exodus, articles), send **one subagent per app in parallel**. Each brief gives the app name, the package, what to collect, that facts come back with source links, and this line: **"Use WebSearch and WebFetch only — do not use the built-in browser (it is in use)."** Check what they bring back.

For every app, write in `notes.md`:
1. **Numbers.** Installs, rating, rating count, last update, size, price and in-app purchase range, monetisation (ads, subscription, one-time), Data safety, developer and their other apps.
2. **Features.** The full list, grouped, with free vs paid marked. Get it from the store description, screenshots, What's new, APK strings and layouts.
3. **Flow.** Every screen from launch to the end of the core loop: splash → onboarding → home → create/edit → preview → export/share → paywall → settings. Use store screenshots, the store video, YouTube walkthroughs and APK activities, layouts and nav graphs. Note the steps and taps needed for the main job.
4. **Reviews.** At least 80 per app: recent ones plus the most relevant, both 1–2★ and 4–5★, from Play's "See all reviews" (`research-sources.md`). Tag each review by theme. Count themes into a ranked list of **frustrations** (with % of negative reviews sampled) and **strengths** (what users praise). Also note what users ask for.
5. **Where they're good / where users get frustrated / where we do better.** Use concrete, evidence-linked points.
6. **Content and editor approach.** For template, editor, "studio" or content apps (invitations, cards, posters, resumes, photo and video editors) this is mandatory:
   - Where templates come from: bundled or remote, CDN or API, how they're cached.
   - Template format: layered JSON or a flat image with text boxes, coordinate system, fonts, premium flags.
   - How the studio works: canvas or View engine, layers, gestures, text editing, undo, export formats, RSVP, sharing.
   - "Create from scratch" vs "edit a template".

   For other categories, describe whatever the app's core engine is instead (for example, how transaction entry and budgeting work).
7. **Code overview.** Framework, architecture hints, key libraries and SDKs (ads, billing, analytics, image, editor, export), backend and endpoints, and *how* the main features are achieved, in 4–8 lines. From an APK, follow `apk-analysis.md`. From a link only, use AppBrain, Exodus, the listing and walkthroughs, and mark each point **verified** (seen in the APK) or **inferred**.

Then write the **short app report** for the HTML (format in `report-template.md`).

## 3. Synthesis across the apps
- **Feature matrix**: features × apps (✓ / paid / ✗).
- **Pain-point heatmap**: themes × apps (frequency).
- **What winners all do** (patterns) and **what fails again and again**.
- **Opportunities**, ranked by frequency × severity × feasibility, each with an ID (O1, O2, …) that is reused later.
- **Stand-out angle**: one sentence on how our app wins.

## 4. Plan our app
- Positioning line, target users, core promise.
- Features as **MVP / v1.1 / Later**. Every feature cites the pain point or opportunity it answers (O-IDs) or is a must-have table stake.
- Monetisation and paywall placement, learned from what users hate in the competitors (forced watermarks, paywall before preview, ad spam, and so on).
- Reference-match mode: confirm the coverage rules from step 0.

## 5. Finalise the screens
- **Screen inventory table:** #, screen, purpose, key components, states (empty, loading, error, offline, premium-locked), entered from → exits to.
- **Flow map** drawn as an inline SVG/HTML diagram: main loop first, then branches.
- Reference-match mode: **mapping table** (reference screen → our screen → kept → improved → O-ID) plus a coverage line ("27/27 reference screens covered, 2 merged, 1 dropped: reason").

## 6. Research UI references for every key screen
1. **Load the design skills first** with the Skill tool: `ui-ux-pro-max`, `ui-styling` and `design` (or their plugin names, such as `ui-ux-pro-max:ui-ux-pro-max`). Use whichever are installed; preflight already handled the missing ones. Use them to ground style, palette, typography, spacing, UX guidelines and accessibility, and balance their principles against what the research shows works in this category. They inform; evidence decides.
   - If Python is missing, `ui-ux-pro-max`'s `search.py` can't run. Read its `data/*.csv` directly: `products.csv` and `ui-reasoning.csv` (grep the category), `colors.csv`, `typography.csv`, `ux-guidelines.csv`, `stacks/jetpack-compose.csv`.
2. For every key screen, collect **3–6 references** from the sources in `research-sources.md`:
   - The accounts the user ticked at kickoff (Mobbin, Page Flows, Refero…), in your browser tab.
   - **All the free sources every time**: Google, Dribbble, Behance, App Store screenshots via Apple's lookup API, Screensdesign, the Adapty paywall library, Figma Community, Pinterest and the others listed.
   - Shipped apps first, then concepts with high likes or real UX research.
   - For each reference: image, source link, proof (rating, likes or "shipped"), and what exactly we take from it.
   - Follow the **access table** in `research-sources.md`:
     - Dribbble, Behance, Bing Images and signed-in sites (Mobbin, Pinterest…): yourself, in your browser tab. They block WebFetch.
     - Google search, App Store lookup, Screensdesign, Adapty and Figma: a UI-reference subagent, in parallel, using WebSearch/WebFetch.
     - Google Images in the browser shows a CAPTCHA: never solve it, use Bing Images.
3. Write **5–6 evidence rules** (NN/g, Material 3, Apple HIG, Laws of UX, Baymard, review data) that every direction must follow.
4. Name the **final base set**: which reference each of our screens follows.
5. Keep it from looking robotic: real content and real data, one clear focal point per screen, varied density, platform conventions, purposeful colour, no generic AI look (see the anti-pattern list in `research-sources.md`).
6. In reference-match mode, the references shape our visual style; the structure comes from the reference APK.

## 7. UI directions and mockups
- **2–3 distinct directions.** Each gets a name, its idea in one line, palette, type pair, icon family, shape and elevation, and motion notes.
- **Icons.** Pick ONE main family per direction, never mixed within one UI: **Lucide, Hugeicons, Solar, Phosphor, or Material Symbols**. Where the direction calls for 3D icons or illustrations: **IconScout** (its connector `search_assets` with `asset: "3d"`) and **Microsoft Fluent Emoji 3D**. Use the real SVG/PNG in the mockups (`research-sources.md` explains how).
- **Mock up every key screen** in each direction as HTML/CSS phone frames with real content. Reference-match mode: same ~80% structure across directions, different skins.
- **Recommendation:** pick one, say what to borrow from the others and what to leave out, plus two risks.
- **Design-system starter** for the chosen direction: colour tokens (light and dark), type scale, spacing, radius, elevation, the icon library and its Compose usage, and core components.

## 8. Build plan (Kotlin + Jetpack Compose)

Follow `compose-build-plan.md`. Cover:
- Architecture and modules, the library choices with a reason each, and the data model.
- The content/template engine and editor design, when the category has one.
- Export and sharing, monetisation SDKs, analytics.
- Build phases with deliverables.
- The **decisions needed from the user** (max 3).

Link each competitor technique you learned to how we do it better or simpler in Compose.

## 9. Build the report, check it, deliver
- Fetch icons once: `node scripts/fetch_icons.js report/icons.json <familyA:style>,<familyB:style>`, for example `solar:bold,ph:fill`.
- Copy `assets/report-kit/example_build.js` to `report/build.js` and fill it with this run's content, using the kit's helpers: `section`, `appCard`, `featureMatrix`, `heatmap`, `opp`, `references(refs/references.md)`, `direction`, `theme`, `phone`, `bnav`, `chips`, `plan`, `sheet` and `modal`. Write only domain components (pads, canvas, template cards…) and screen bodies yourself.
- Build ONE self-contained HTML at `report/<AppName>-blueprint.html` following `report-template.md`, and copy it to the working-folder root. Keep it **short and on point**: tables and bullets over prose, and the length caps given there.
- Check it: open it in the built-in browser, or take a headless Chrome screenshot. Then confirm every section renders, images load or have a fallback, the mockups don't overflow, and the links work.
  - A local file often renders as an offline snapshot, so remote images and fonts won't load there. That's expected. The kit's fallbacks (system fonts, hidden broken 3D images, "image unavailable" boxes) keep the layout intact.
  - Check for clipped mockups with JS: no `.scr` should have `scrollHeight > clientHeight`.
- Give the user the file. The chat reply is 5–8 lines: the verdict, top 3 opportunities, recommended direction, decisions needed, and any assumptions.
- When the user gives feedback on a run, add the lesson to `references/lessons.md`.

## Hard rules
- **Evidence over opinion.** Every claim about a competitor links to its source or is marked *inferred*. Review numbers come from the reviews you actually sampled; say how many.
- **Quotes.** Paraphrase reviews; quote at most a few words.
- **APKs are for analysis only.** Don't reuse their code, templates, artwork, fonts or copy. Don't download APKs yourself from mirror sites: if a competitor's APK is needed, ask the user to upload it.
- **No credentials.** If Mobbin or another site needs a sign-in, use the user's existing session in the built-in browser or ask them to sign in. Never type passwords.
- **Short.** The report is a decision tool, not an essay.
