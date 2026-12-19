# Time's Arrow

Version **1.3.0**, app ID **1138265**. Orange topographic watch face for round-screen Amazfit watches: 480×480 (Balance 2 family, Balance 3, Balance, Active Max, Cheetah Pro, T-Rex 3 family and others), 466×466 (Active 3 Premium, Cheetah 2 Pro, T-Rex 3 Pro 44 mm, T-Rex Dual Solar) and 454×454 (T-Rex 2, Cheetah Round, T-Rex Ultra). Each target ships native-resolution artwork under `assets/r480`, `assets/r466` and `assets/r454`; widget geometry is written in a 480-pixel reference space and scaled at runtime from the device width.

## Editor settings

Long-press the face and open the pencil/edit screen. The compact 24px Infocal Z style editor has 11 rows:

- **Top, Top right, Bottom right, Bottom, Bottom left, Top left** — six independent edge complication slots. Each row opens a native full-screen list with the same 12 fields as Infocal Z: Date, World time, Distance, Battery, Steps, Next sun event, Calories, Heart rate, Temperature, Sunrise, Sunset, Empty. Defaults, in slot order (Top -> Top right -> Bottom right -> Bottom -> Bottom left -> Top left): Date, World time, Distance, Battery, Steps, Next sun event.
- **Main** — 21 colours. Index 0 is the original orange; 1–20 are the shared Neo palette. Recolours the chevron panels, diagonals, graph arcs and rim values through pre-generated layers (`layers/base-{main}.png`, `rim/value/{main}/*`).
- **Accent** — 21 colours. Recolours the height-line contours (`layers/contours-{accent}.png`).
- **Height lines** — Off / On (On by default) shows or hides the contour layer.
- **Font** — Balance 2 (default) or Balance 3, the supplied numeral sheet at its original proportions. Balance 3 includes a colon and applies to both awake and AOD layers.
- **AOD** — Time (default) or Full. Full draws the tick ring and the six edge texts in grey from the last awake snapshot; the snapshot is restored cold from `balance21-aod.bin`.

Edge fields render with a white label and a main-colour value, e.g. `FRI 27 NOV`, `EST. 04:09`, `DIST 6.4 KM`, `BATT 78%`, `STEPS 8496`, `SET 15:42`, `CAL 1234`, `HR 56`, `TEMP 21C`.

## Face Timer and companion apps

Companion: **Face Timer**, app ID **1139772**. Any edge slot set to **World time** shows the first world clock normally (`EST.` label, with the New York/Washington DST-aware fallback) and switches to a curved `TMR MM:SS` / `TMR H:MM:SS` countdown while Face Timer runs. Tapping that slot opens Face Timer when the app is installed. Tapping the heart-rate area opens **Health Overview** (app ID 1139582) when installed. Launches are checked with `getAppIdByName` so nothing happens if the companion app is absent.

The runtime uses the modern API 2.0 bridge in `modern-adapter.txt` (`@zos/ui`, `@zos/sensor`, `@zos/router`, `@zos/fs`, `@zos/device` and guarded `@zos/share-storage`), generated into `watchface/index.js` together with `baseline-runtime.txt` by `scripts/balance21-timer-runtime.cjs`. API 2.0 keeps T-Rex 2 (API 2.1) compatibility; on firmware without share-storage the World time slot simply shows world time. Only an active countdown gets a one-second interval; intervals stop in AOD, on pause/destroy and when the countdown ends. Full AOD keeps a world-time snapshot rather than a stale countdown.

## Build

```powershell
npm install
npm run generate
npm test
npm run build
npm run verify
npm run preview
```

`npm run generate` rebuilds `watchface/index.js` from `baseline-runtime.txt` and `modern-adapter.txt`. `npm run artwork` regenerates `assets/r480` and rescales `assets/r466`/`assets/r454`. `npm run build` (no device argument) builds every declared target with the full device catalogue from `scripts/device-catalogue.cjs`; `npm run preview` builds the Balance 2 package for a hosted developer preview and regenerates `install-qr.png`. `npm run verify [zab]` checks the packaged assets, device sources and editor rows.

## History

- 1.0.x–1.1.x: original Balance 2.1 Timer / Time's Arrow development (Balance 2.1 contour redraw, Balance 2 and Balance 3 numerals, curved HR 50–180 scale, Face Timer countdown protocol, one-second timer scheduling, handoff experiments and diagnostics). Diagnostic UI from 1.1.3–1.1.8 was removed in 1.1.9.
- **1.2.0**: configurable edge complication fields, Main/Accent colour variants as pre-generated layers, Height lines setting, native 466/454 artwork, modern API bridge and compact 11-row editor. Timer countdown now follows any slot set to World time.
