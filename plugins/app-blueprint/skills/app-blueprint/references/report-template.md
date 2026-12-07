# The HTML report

One self-contained file: `report/<AppName>-blueprint.html`. It is a decision tool for the user and their developer. Keep it **short and on point**.

## Look
- One file. The CSS is inline. Use a system font stack, or one Google Font via `<link>`; don't base64-embed fonts unless the file must work fully offline. Icons are inline SVG.
- Calm editorial light theme: max width about 1100px, a sticky section nav at the top, generous spacing, tables with zebra rows, small tags for ✓ / paid / ✗ and for *verified* / *inferred*.
- Images are hotlinked from their CDN, `loading="lazy"`, wrapped in a link to the source, with alt text and a grey fallback box when they fail. Every reference shows its source.

## Sections (in this order) and length caps
1. **Hero verdict.** One headline sentence (the big idea, for example "Make pace, not balance, the hero"), then 3 bullets: top opportunity, stand-out angle, recommended direction.
2. **Market snapshot.** One table: app · installs · rating (count) · updated · monetisation · price · size · framework.
3. **App reports**, one card per app, **≤ 250 words plus small tables**:
   - one-line verdict;
   - features (grouped chips, with paid marked);
   - **Where it's good** (3–5 bullets);
   - **Where users get frustrated** (ranked themes with % of the sampled negative reviews, plus a few words of evidence);
   - **Where we do better** (3 bullets, linked to O-IDs);
   - **Templates and studio approach** (or core engine): 3–5 lines;
   - **Code overview**: framework, key libraries, how the core features work, 4–8 lines, with verified/inferred tags;
   - sample size line ("92 reviews read, 1–5★, Oct–Dec 2026").
4. **Across the apps.** Feature matrix, pain-point heatmap, "what winners all do", "what fails again and again".
5. **Opportunities** O1…On (ranked) and the **stand-out angle**.
6. **Our app plan.** Positioning, target users, features as MVP / v1.1 / Later (each with an O-ID), monetisation and paywall placement.
7. **Screens and flow.** Screen inventory table and flow-map SVG. In reference-match mode, add the mapping table and the coverage line.
8. **Evidence rules** (5–6), each with its source.
9. **Per-screen base.** For each key screen: the **feature checklist** (what to add; who has it; must-have, differentiator with O-ID, or skip) and a row of **design references** from any niche (image, source, "fits because", "what we take"). Then the **final base set**.
10. **Directions.** One per UI option the user ticked (1–3): the idea, palette swatches, type sample, icon family, then **every key screen mocked up** in phone frames. Under each direction: a one-line **design basis** (the `ui-ux-pro-max` product row, style and type pair it follows), the **design decisions** table (brief says → we do → why), and the **pre-delivery checklist** result (pass / fixed, nothing failing).
11. **Recommendation.** Why this direction, what to borrow from the others, what to leave out, two risks.
12. **Design-system starter.** Built from the step-7 design brief: tokens (light and dark) with their contrast ratios, type scale, spacing (4/8dp), radius, motion tokens (duration + easing), icon library and its Compose usage, core components with pressed, disabled, loading and empty states.
13. **Build plan (Kotlin + Compose).** Stack table, modules, the engine blueprint (if any), the competitor technique → our approach table, and phases.
14. **Decisions needed** (max 3) plus the **assumptions** made.

## Consistency pass (before the final check)
Different sections are written at different times, so they drift apart. Before sending, read the built report once as a checker and make every section say the same thing:

| Compare | Typical mismatch |
|---|---|
| Feature matrix ↔ plan table ↔ recommendation | A feature is "v1.1" in one place and "Later" in another |
| Plan ↔ mockups | A count or label differs (24 vs 12 pads, 3 vs 5 templates) |
| Monetisation ↔ pack/template sheet ↔ paywall copy | "Watch one ad" in one place, "no ads ever" in another; a free feature sold on the paywall |
| Paywall copy ↔ MVP | The paywall sells features that aren't in the first release |
| Navigation ↔ MVP | A tab for a feature that ships later |
| Header ↔ body | "One direction" in the header, leftover "Version A / B" labels in tables and reference notes |
| Numbers ↔ sources | Counts or prices that differ between the app report, risks and build plan |

Fix each mismatch in the build data (one answer per fact), rebuild once, and grep the HTML for leftover labels of directions or versions that were dropped.

## Mockup rules
- Phone frame: 360×780 CSS px, 28px radius, status bar, and a Material 3 navigation bar where it applies. Show screens side by side in a scrollable row per direction.
- Use real content (real names, dates, templates or images, real prices), one focal point, the direction's tokens as CSS variables, and its single icon family inline.
- Include the key states where they matter: empty, loading skeleton, premium-locked, success/export.
- Reference-match mode: each mockup is labelled with the reference screen it maps to.
- Mockups must not overflow or overlap. Check them in the built-in browser at about 1280px wide, and at 390px for the phone frames.

## Writing style
Tables and bullets. No filler, and nothing restated. Numbers with their source. Plain words. A developer should be able to start Phase 1 from this report alone.
