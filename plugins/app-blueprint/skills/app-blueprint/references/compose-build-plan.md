# Build plan: Kotlin + Jetpack Compose defaults

These are the defaults. Change one only when the research gives a reason, and say why. Before naming versions, check the current stable ones (Compose BOM, AGP, Kotlin) with a quick search.

## Stack (one line each in the report, with the reason)
| Area | Default | Why / alternative |
|---|---|---|
| Language and UI | Kotlin 2.x, Jetpack Compose (BOM), Material 3 under our own theme | Material 3 components, our tokens |
| Architecture | Single activity, UDF/MVVM: `ViewModel` + `StateFlow<UiState>` + events | Testable, standard |
| Navigation | Navigation Compose with type-safe routes (or Navigation 3 if the project already uses it) | Deep links for shared invites and RSVPs |
| DI | Hilt | Koin for small apps |
| Local data | Room (projects, drafts, cached catalogue) + DataStore (prefs) | Offline-first drafts |
| Network | Retrofit + OkHttp + kotlinx.serialization (or Ktor) | Template catalogue, remote config |
| Images | Coil 3 | Compose-native, caching |
| Background work | WorkManager | Template prefetch, export, uploads |
| Remote | Firebase: Analytics, Crashlytics, Remote Config, Storage or a CDN (Cloudflare R2 / CloudFront) for templates | Remote Config also drives the paywall and A/B tests |
| Monetisation | Play Billing, or RevenueCat (faster paywall tests); AdMob + UMP only if ads are in the model | From review evidence |
| Animation | Compose animation APIs + Lottie Compose | Celebrations and empty states |
| Media (if needed) | Media3 Transformer / ExoPlayer for video invitations; CameraX; ML Kit subject segmentation for background removal | |
| Quality | Baseline Profiles, R8, LeakCanary (debug), Compose UI tests, screenshot tests | Smooth editor, small APK |

## Modules
`:app` · `:core:designsystem` (tokens, theme, components, icons) · `:core:model` · `:core:data` (repositories, Room, network) · `:core:common` · `:feature:onboarding` · `:feature:home` · `:feature:templates` · `:feature:editor` · `:feature:export` · `:feature:paywall` · `:feature:settings`. Merge them for a small MVP; keep `designsystem` separate from day one.

## Template and editor engine (for template, editor or studio apps)
**Template model (JSON, versioned):**
```json
{ "id": "wed-0142", "v": 2, "ratio": "5:7", "size": [1500, 2100],
  "bg": { "type": "image", "src": "bg/wed-0142.webp" },
  "layers": [
    { "id": "t1", "type": "text", "box": [0.12, 0.30, 0.76, 0.10], "rot": 0,
      "text": "{{bride}} & {{groom}}", "style": { "font": "PlayfairDisplay", "size": 0.06,
      "color": "#3B2F2F", "align": "center", "spacing": 0.02 }, "editable": true },
    { "id": "s1", "type": "sticker", "src": "st/floral-07.webp", "box": [0.05, 0.02, 0.9, 0.2] }
  ],
  "fields": ["bride", "groom", "date", "venue"], "tags": ["wedding", "floral"], "premium": false }
```
- Use **normalised coordinates (0–1)**, so one template fits every screen and every export size.
- Use **fields** (`{{bride}}`), so the "fill in details" form fills the whole card in one step. Users love this.
- **Catalogue:** a remote JSON index (pages, categories, thumbnails) cached in Room, with full template packs downloaded on open and fonts downloaded on demand.

**Editor in Compose:**
- **State:** an immutable `EditorState(layers, selection, history)`. Undo/redo is a stack of snapshots or commands.
- **Canvas:** a `Box` sized to the ratio. Each layer is a composable with `Modifier.graphicsLayer` (translation, scale, rotation) and `pointerInput { detectTransformGestures }`. Add selection handles, snapping guides (centre and edges) and haptics.
- **Text:** edit inline through an overlaid `BasicTextField`, with a sheet for fonts, colour, size and alignment. Measure with `TextMeasurer` for auto-fit.
- **Panels:** bottom tool bar (Text, Photo, Stickers, Background, Layers), bottom sheets, a layers list with reorder and lock.
- **Export:** render offscreen from the same model at full resolution on an Android `Canvas`, so the export matches the preview pixel for pixel. Output PNG/JPG; PDF via `PdfDocument`; optional video via Media3 Transformer. Share through FileProvider. Remove the watermark with premium.
- **Share and RSVP (if relevant):** a web link with an RSVP page backed by Firestore or Supabase, opened through a deep link.

## Capability check (every niche; before the report)
For **every** planned feature (MVP, v1.1 and Later), write one row and confirm that the stack, engine or phases already include what it needs:

| Feature | Needs (capability · permission · library · limit) | In the plan? |
|---|---|---|
| e.g. Tempo control on loops | Time-stretch library (pitch stays the same), CPU budget | Engine row |
| e.g. Export MP3 | An MP3 encoder (Android has none built in: LAME, LGPL) | Export row |

- **Anything missing is a blocker.** Add it to the stack or engine table, or move the feature to a later phase, before the report. Show the table, or at least its blockers, in the build plan.
- **Commonly missed, by area** (check the ones that apply):
  - **Media:** encoders and decoders (MP3, AAC, video codecs), time-stretch or pitch, sample rate, latency, audio focus, route changes (headphones, Bluetooth), background playback (MediaSession).
  - **Device access:** permissions and their foreground-service types (mic, camera, location, media projection), asked in context.
  - **Content:** an offline first run (bundle one starter pack or template set), download size, a **memory budget** for decoded media or large canvases, and an **authoring tool** if we must produce many templates, packs, lessons or levels (add it as a phase).
  - **Rendering and export:** full-resolution export, PDF, font licences and embedding, watermark rules.
  - **Data:** offline-first storage, sync and backup, encryption for sensitive data, migrations.
  - **Platform:** minSdk vs the APIs used (AAudio, photo picker, notification permission), tablets and landscape, localisation.
  - **Business:** billing products and trial reminders, ad SDK rules for kids (Families), the Data safety answers.

## Phases (adapt; each has a deliverable)
1. Design system and app shell: tokens, theme, components, navigation, empty states.
2. Core loop: catalogue, template preview, fill-details form, editor basics, export.
3. Studio depth: layers, stickers, photos, fonts, undo/redo, drafts.
4. Monetisation: paywall (placed by the evidence), billing, premium gating, ads (if any).
5. Growth: sharing, RSVP or links, onboarding personalisation, ratings prompt, analytics events.
6. Quality: performance (Baseline Profiles), accessibility, localisation, crash-free, store assets (the `ss-flow` skill).

## Competitor technique → our approach
Add a small table linking each competitor technique to our approach, for example: "Flat image + 2 text boxes (App B) → layered JSON with fields: every element editable, one-step fill-in." Keep only the rows that change a decision.
