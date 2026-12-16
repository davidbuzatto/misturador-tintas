# Paint Mixer

[Português](README.md) · **English**

A web app for **scale modeling**: pick the paint line you own (Acrilex, Tamiya, Vallejo, Mr. Hobby, Humbrol, AK,
AMMO, Scale75, Tom Colors, Phoenix, Talento, Artesanía Latina, OcCre, Createx, Kaleido…), the color you want to match (from any of 20 catalogs, including the FS 595, RAL, BS 381C and RLM standards) and the app computes the mix.
Paint is treated as **pigment** (Kubelka-Munk spectral model), not as an RGB average, which is what makes the prediction
land close to what happens on the bench. Plain JavaScript, ES modules, **no build step and no dependencies**.

The interface is available in Brazilian Portuguese and English (switch it at the top right).

## What it does

- **Mixes and compares:** build a recipe with an amount and a "strength" per paint; see the computed color, the ΔE00
  (perceived color difference) to the target, and four mixing models side by side (pigment vs. RGB).
- **Suggests recipes:** the automatic search finds mixes of 1 to 4 paints that approach the target, optionally using only
  the paints you own.
- **Target color from any catalog:** more than 5,000 colors in 20 catalogs, or a free color, picked in a built-in picker (saturation/brightness square, hue bar, hex code, **color picked from a photo** opened in the app itself (works on phones too) and, in desktop Chrome and Edge, an eyedropper to pick a color from the screen) (the "Show finish" option labels swatches as matte, gloss, metallic, etc.).
- **Equivalents in other brands:** for the target (or for the computed mix), the closest paints in each brand (by ΔE00)
  and, when the manufacturer declares the equivalence, an **AMMO** or **AK** badge.
- **Full catalogs:** a button at the top of the page opens every paint of each brand, including the metallic,
  clear and effect paints that are left out of mixes. Filters by brand, line, finish and search; clicking a paint shows
  its details and the closest ones in other brands (for a metallic, only metallics are compared). It changes nothing in the app.
- **Saved recipes:** keep recipes, rename them, record the color you actually got to measure the model error, and reorder the list (arrows or by dragging the ⠿ handle). The **backup** (JSON) keeps recipes, projects and the paints you own, and importing adds to what you already have, without duplicating.
- **Partner projects:** a card before "About" with other scale modeling projects, such as [ScaleStash](https://erikprata.github.io/scalestash/), by Erik Prata, to manage your stash (the list is in `js/data/parceiros.js`).
- **Utilities (lighten and darken):** pick a finished color (a paint from a line, a saved recipe or a project recipe) and see what to add, with paints from the same line, to make it lighter or darker, with the resulting color for each number of drops.
- **Projects:** one project per model (for example, an F-14D 1/48), with a name (the only required field), scale, kit brand, subject, start and end dates, and notes. A project's recipes are copies of the saved ones ("Copy to…", or picking the project when saving a new recipe) and can be reordered too (so can the projects). Each project can be exported on its own, and an old backup can be brought in as a new project: when importing it in card 8, the app asks whether the recipes go into the saved recipes or a new project.
- Light/dark theme, keyboard use and phone-sized screens.

## How to use

At the top of the page there is a **"How to use it, step by step"** guide, with a complete example (reproducing Tamiya XF-18) and a **"Do the example for me"** button that performs the first steps on screen. In short:

1. In **1 · Mix**, choose the brand and line of the paints you own (each recipe uses a single line) and add paints with
   "Add paint". The recipe also appears **in drops** (for small amounts), with optional **airbrush thinning**, and right there you see the mix color next to the target, the ΔE and the "Save recipe" button.
2. In **2 · Target color**, choose the color to reproduce (one tab per brand; "Free" accepts any color).
3. In **3 · Result**, compare the colors at a larger size and the mixing models. Use "Suggest an automatic mix" to let the app look for a recipe, or "Fix this mix" to know how many drops to add to what is already in the cup (optionally from the color that actually came out, typed or picked from a photo).
4. In **4 · Equivalents**, see the closest paints in other brands.
5. Save the recipe (in card 1) and, after really mixing, record the "color obtained".

At the top of the page are the **language** and the **theme** (the system's, which is the default, light or dark).

On the first visit the app opens clean (no mix or recipes, with Tamiya X-2 White as the target color) and the guide starts closed. Data stays in your browser (nothing is sent to any server); the **"Reset settings"** button at the top deletes recipes, projects, "owned" paints and preferences and returns to the initial state. Shortcuts: in the color pickers, **Enter** chooses; in the
paint dialog, the full catalogs and the target colors, right-click (or long press, on a phone) marks "I own this paint" (the border turns green and the mark applies across the app), **Mark the visible** marks every paint filtered by the search box at once, and **Esc** closes.

## Installing on a phone or computer

The app is installable (PWA) and, after the first visit, works offline (handy at the workbench). In Chrome or Edge use
"Install app" in the menu (or the install icon in the address bar); on Android, "Add to Home screen"; on iPhone
(Safari), Share → "Add to Home Screen". Saved recipes, projects and "I have it" marks live in that device's browser storage, so use
"Export backup" to move them between devices. A new version of the app shows up the next time it is opened after publishing.

## Running it

ES modules and `fetch` do not work when `index.html` is opened straight from disk (`file://`). Serve the folder over HTTP:

```bash
node tools/servidor.mjs        # http://localhost:8080/  (optional port: node tools/servidor.mjs 3000)
```

Any static server works (for example, the VS Code Live Server extension). Tests: `npm test` (Node 22 or later, no
dependencies). The site is published with GitHub Pages by `.github/workflows/pages.yml`, which runs the tests first.

## Catalogs and where the colors come from

All colors are **on-screen approximations**, extracted from PDF catalogs, manufacturer websites or product images.
Metallic, translucent and fluorescent paints are the ones that stray the most; swatches that are gradients in the
original show a dashed border. Paints marked **≈ approx.** have an approximate color (gradient, read from the bottle
photo or from a thin swatch): they are fine for browsing but are not used as mixing ingredients.

| Catalog | Colors | Lines | Source |
|---|---:|---|---|
| Tamiya | 181 | Acrylic, Lacquer | official website images (dominant color of the central region) |
| Revell | 171 | Aqua Color, Email Color | official website (median of the color sphere) |
| BS 381C (British Standard) | 122 | — | [Scalemates](https://www.scalemates.com/colors/palette.php?id=4) (on-screen colors, with English names) |
| FS 595 (AMS-STD-595) | 653 | — | <https://ams-std-595-color.com/> |
| Vallejo | 892 | Model Color, Model Air, Game Color, Game Air, Xpress, Mecha, True Metallic, Liquid Metal, Premium | list and names from the *Catalogue 2026* (PDF); colors from the official website (the painted trapezoid in each paint's photo), which fixes Mecha Color (darkened in the PDF) and the metallics. Swatches that are gradients on the site (True Metallic and Liquid Metal, washes, effects, most of Xpress) are flagged as approximate. Premium Color, not on the site pages, keeps the PDF color |
| Mr. Hobby (Gunze) | 443 | Mr. Color, Aqueous Hobby Color, Acrysion | *Catalogue 2024-2025* (PDF) |
| Humbrol | 147 | Acrylics | images from <https://uk.humbrol.com/catalogue> |
| RAL Classic | 216 | — | <https://www.ralcolorchart.com/ral-classic/> |
| RLM (Luftwaffe) | 42 | — | [Scalemates](https://www.scalemates.com/colors/palette.php?id=2) (on-screen colors; Scalemates only gives the number, so the name is the code, "RLM 02") |
| AK | 177 | Standard, Civil, Military | Real Colors catalog (PDF) |
| AMMO by Mig | 597 | Acrylic Colors, ATOM, IONIC | *Catalogue 2024* and *IONIC Smart Colors* leaflet (PDF) |
| Scale75 | 549 | Scalecolor (with Metal n' Alchemy and Inktense), Fantasy & Games, Warfront, Instant Colors, FX Fluor, Scalecolor Artist, Flow (oil), Drop & Paint, Scalecolor Games | official site <https://scale75.com> (brush swatches; Drop & Paint and Scalecolor Games only have the bottle photo, so their color is approximate) |
| Tom Colors | 179 | Acrylic Colors (TC), UP (TCUP) | official store <https://www.tomcolors.com.br> (brush swatches; for the UP line, the paint applied on a card in the ad photos; five UP colors sold only in the set have a paint puddle or an estimate; six Skin Tones only have photos of a painted head, so those colors are approximate) |
| Phoenix | 597 | Federal Standard, RLM, British Standard, RAL, ANA, IJA, IJN, Regia Aeronautica, Soviet & Russian (AMT), USN | the shop's website catalog <https://phoenix-special-colors.com.br> (**Duco** and **polyester** automotive paints; the colors are digital values chosen by the shop, not measured from paint, and differ a little from the FS 595 and RAL charts) |
| Talento | 282 | Acrylic Color, Metallic, Game, Artes, Metallic Artes, Clear, Speed | 2023/4 modeling catalog (PDF; the swatches are vector brush strokes, and the color is what the PDF shows, CMYK converted to RGB; powder pigments, kits and diorama products are left out) |
| Artesanía Latina | 43 | Acrylic (semi-matte; 4 metallics) | official store (color from the colored band in each paint's first photo; for metallics, from the bottle). Sets and thinner are left out |
| OcCre | 23 | Acrylic (matte; 3 metallics) | official store, cross-checked with the brand's reference table (paints × models): the 23 paints in the table, sold individually in 20 ml; bitumen, primer, varnish and stains are finishes and are left out, as are the sets. Color from the digital swatch (circle) in the first photo |
| Createx | 236 | Airbrush Colors (Opaque, Transparent, Fluorescent, Pearlized) and Wicked Colors (Opaque, Colors, Detail, Fluorescent, Pearl & Metallic, Pearl Flake) | official store. Airbrush Colors: color from the brand's digital gradient swatch (opaques: the loaded band; transparents: the middle, one coat), but for several opaques it does not even match the bottle photo's hue. Wicked: the swatch is a 3D-rendered blob with light and shade. So the colors are flagged as approximate and Createx is for browsing and target colors only, with no mixing set. Sets, bases and Glow in the Dark are left out |
| Kaleido | 168 | Primary, Mecha, Auto, Translucent, Metal | Gaahleri official store (color from the swatch rectangle in each paint's first photo; the painted part, a 3D render, is not used). Finish as printed on the swatch: gloss, matte (K037–K048), metallic (Metal and the Auto K3xx), translucent. Sets: Primary and Primary + Mecha + Auto |
| Acrilex | 223 | Matte ("Fosca", 95), Gloss ("Brilhante"), Chalk, Acrylic Colors, Metal Colors, Neon | 2025 "Manualidades" catalog (PDF): Matte is on pp. 36–37; the other lines on pp. 39, 41, 43, 45 and 92–93 (color measured from the rendered brush strokes; strongly glossy blobs in Acrylic Colors are flagged as approximate). Fabric, relief, glitter and PVA paints are left out. Metal Colors, Neon and the iridescents are catalog-only |

Each source has its own method, described in [`ferramentas/README.md`](ferramentas/README.md) (scripts to redo the
extraction, in Portuguese) and [`legado/README.md`](legado/README.md) (the Acrilex method and historical material).

## How the calculation works

- Each color (hex) becomes a **smooth spectral reflectance** (sigmoid of a polynomial, 3 coefficients, fitted with
  Nelder-Mead), using Wyman's color matching functions and the D65 illuminant.
- The mix uses **Kubelka-Munk**: K/S weighted by amount × strength × estimated scattering (`S = 0.05 + 0.95·Y^0.7`), with a
  residual correction so that a pure paint returns exactly to the catalog hex.
- Color difference is measured in **ΔE00 (CIEDE2000)**; the automatic suggestion does a grid search over weights and
  refines in 1% steps.
- The page lists the references (Kubelka-Munk, CIEDE2000, CIELAB, sRGB, Wyman et al., Jakob and Hanika, Mixbox,
  Nelder-Mead) in the **About** section.

### Ingredient paint line

Each recipe uses **a single line**: paints with different chemistries (acrylic, lacquer, enamel) do not mix on the bench.
Metallic, pearl, translucent and fluorescent paints are hidden as ingredients, because the model is valid for opaque,
matte pigments. "Owned" paints are stored per catalog paint (they apply to every set that has the paint). The automatic suggestion uses anchor paints (white, black, primaries),
chosen by color proximity in each line (fixed for Acrilex); in lines with more than 120 paints, the pair search uses the 60
closest to the target, so it answers in about 1 s. Phoenix sells every color in two types, **Duco** (lacquer) and **polyester**, so it shows up as two ingredient lines with the same colors. For Talento, Acrylic Color, Artes and Game (the same water-based acrylic) form a single line; metallics, Clear, Speed and neon are only in the reference catalog.

### Equivalents in other brands

The number next to each paint is the ΔE00 (lower = closer; green below 2). The **AMMO**/**AK** badge shows that the
**manufacturer itself** declares the equivalence: the conversion tables of those two catalogs were read and linked to the
paints in our catalogs in both directions (about 1,500 links), including the standard references they cite (`RAL 9005`,
`FS 36081`). The badge says what the manufacturer claims; the ΔE says how well the on-screen colors agree, and the two can
differ, because catalogs use swatches from different sources.

## Limitations

- Catalog colors are approximations; **always test** the mix before painting. Wet acrylic usually dries a little darker,
  and the finish changes perception.
- The model does not represent metallic sheen, pearl, translucency or fluorescence.
- The app knows nothing about dilution, layer thickness or the base color; "strength" and the colors obtained in saved
  recipes are there for calibration.
- Catalogs change over time; the data reflects the editions listed in the table.

## Development

```
index.html            page markup (texts use data-i18n)
css/styles.css        styles (automatic light/dark theme)
dados/*.json          color catalogs (the app's data)
js/
  main.js             entry point: language, data, state and modules
  i18n/               pt-BR and en texts (index.js: t(), applyStatic(), setLang())
  color/              color engine (pure, no DOM; also runs in Node)
    convert.js  deltaE.js  optimize.js  spectral.js  mixing.js  suggest.js  nearest.js
  data/
    catalogs.js       loads and normalizes the JSONs; tabs, lines, names
    sets.js           paint lines that can be ingredients (filters and anchors)
    equivalences.js   equivalences declared by manufacturers
  data/acabamento.js  normalized finish (matte, satin, gloss, metallic, clear, effect) and filters
  state/              store.js (state and localStorage), backup.js (export/import), projetos.js (projects and reordering), tenho.js ("owned" per catalog and bulk marking)
  ui/                 one module per screen section (help.js: step-by-step guide and example)
tests/                tests (node --test)
tools/servidor.mjs    static server for development
ferramentas/          data extractors (Node)
legado/               historical material (outside the app and the site)
catalogos/            old static HTML pages (Tamiya, Revell, Acrilex)
```

- **Tests:** `npm test`. They include equivalence tests against the original engine (values recorded in
  `tests/golden.json`, to make sure refactoring does not change the calculation) and tests for each catalog's data, the
  ingredient lines, the equivalences and internationalization.
- **Adding an ingredient line:** one entry in `INGREDIENT_SETS` (`js/data/sets.js`).
- **Adding a target catalog:** a JSON in `dados/`, the mapping in `buildCatalogs` and the tab in `TARGET_TABS`
  (`js/data/catalogs.js`); tag each paint with `line` if the catalog has lines.
- **Texts and languages:** all texts live in `js/i18n/pt-BR.js` and `js/i18n/en.js` (a test requires the same keys and
  placeholders in both). In HTML use `data-i18n`; in JavaScript, `t('key', {variable: value})`. For a new language, create
  the dictionary and register it in `js/i18n/index.js`.

## Credits, license and notices

- **Idea and direction:** [Prof. Dr. David Buzatto](https://davidbuzatto.com.br/).
- **Development:** [Claude](https://claude.com/claude-code) (Anthropic), an AI assistant, under the author's direction.
- **Scale75 catalog:** proposed by [Marden](https://github.com/mardden), who put together the first version of the data from
  Scalemates; the current data were rebuilt from Scale75's official website and adjusted by the author.
- **License:** code under the [MIT license](LICENSE). The color data are approximations derived from third-party catalogs
  and websites, provided for informational use, without warranty and **without affiliation, sponsorship or endorsement**
  by the manufacturers; names and trademarks belong to their owners.
