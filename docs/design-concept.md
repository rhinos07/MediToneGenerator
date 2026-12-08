# MediTone — Design Concept "Ink Wash"

Status: implemented in `index.html`, `ink.js` and `scenes.js`. The look follows the *Chinese Ink Wash* style of [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) (xieyi ink painting on rice paper). The previous design (brass bowl, forest colours) is kept in the git history and in [`design-mockup.html`](design-mockup.html).

| Mountain lake | Moon night |
|---|---|
| ![lake](img/ink-lake.jpg) | ![night](img/ink-night.jpg) |

## 1. Goal

The page is an ink painting on warm rice paper: black ink in five tones, and **one** red, the vermilion seal, which is the play button. The *Mountain lake* stays in plain black ink. *Pine grove* and *Moon night* use the same brush and the same layout, but in colour, close to the earlier forest and candle-night scenes (see section 6). Most of the page is empty paper (留白): water, sky, mist, silence. The bowl and the controls live in that empty centre.

## 2. Design principles

1. **Everything is a brush stroke.** Mountains, pines, reeds, the bowl, the breathing ring, the underlines and the slider tracks are painted with the same brush engine. No vector outlines, no flat fills, no boxes, no shadows. Glows are used only for real light sources in the coloured scenes (sun, moon, lanterns).
2. **Empty paper is space.** The centre column stays blank. If a view gets busy, remove ink rather than add tone.
3. **One red.** Vermilion `#b02e22` is used only for the seal (play / pause, app icon). Never a red wash, never red text.
4. **Slow motion only.** Mist drifts, ink rings spread on the water, the breathing ring is painted stroke by stroke. Nothing moves faster than a breath.
5. **Generated, not photographed.** All paintings are drawn in code at load time. Apart from the icons there are no image files.

## 3. Scenes

| Scene | Picture | Water (ink rings) |
|---|---|---|
| **Mountain lake** (default) | Far ranges dissolving into mist, a near range with hemp-fibre texture and moss dots, a cliff with a pine leaning over the lake, reeds. Below a dry shore line the mountains are mirrored in the water: pale, foreshortened, broken by thin gaps | yes |
| **Pine grove** | Green ink on a golden wash. Two old pines frame the page, far hills in a wide golden mist, a low bank with moss dots. A low sun with slow rays; motes of light float up | no |
| **Moon night** | Indigo ink on a violet wash, with stars. The moon and its shimmering road on the water; three small lanterns float on the lake; reeds | yes |

![grove](img/ink-grove.jpg)

**The ink follows the session arc.** Ink density and mist change slowly: the painting is pale and misty while *Arriving*, clearest in *Stillness*, and fades into mist while *Returning*.

**Changing the scene** grows the new painting inside a spreading drop of ink with a dark tide line (ink-bloom transition).

**Ink rings on the water** follow the audio. A sudden rise in level (a bowl strike, a new phrase) sends a strong ring; quieter passages send fewer, fainter ones. When paused, a faint ring appears now and then.

## 4. Layout

The layout is unchanged: brand at the top, bowl in the centre, then the seal (play), time, session progress, phases and presets, and *Settings* at the bottom. A title inscription, 静水流深 ("still water runs deep"), stands in a vertical column at the top right, as on a hanging scroll.

![mobile](img/ink-mobile.jpg)

## 5. The singing bowl

- Painted xieyi: one pale body mass and two loaded strokes whose dark edge is the contour. The front lip is one burnt-ink stroke, the back lip a broken pale one. One dry line is the engraved band, the cushion is a pale wash, the mallet one even stroke.
- **Water inside the bowl** is blank paper. Ink rings follow the audio level, as before.
- **Breathing guide:** the ring around the bowl is an ensō, painted once more in each step. *Breathe in* is a wet, loaded stroke, *hold* a pale thin line, *breathe out* a dry stroke that breaks into flying white (飞白). A pale wash behind the bowl grows and sinks with the breath. Cue text, patterns and chime are unchanged.
- Tap the bowl to play or pause.

## 6. Colour

| Token | Value | Use |
|---|---|---|
| `--paper` | `#f2ecde` | page, drawer, everything |
| `--text` | ink at 90 % | headings, values, chosen items |
| `--text-soft` | ink at 74 % | labels, status, presets |
| `--text-faint` | ink at 66 % | hints, small labels |
| `--line` | ink at 30 % | field underlines |
| `--vermilion` | `#b02e22` | the seal only |

The paintings use the five ink tones (焦 .96, 浓 .82, 重 .60, 淡 .34, 清 .16) as opacity multiplied onto the paper; ink shifts from cool grey at low density to warm black at full density. On plain paper every text token has a contrast of at least 4.5:1.

**Scene palettes** (`PAL` in `scenes.js`, compositor in `ink.js`). Each scene sets a wash on the paper (top, horizon, bottom), an ink ramp (thin → full density), a mist colour, lights and a final tint. The mountain lake uses the defaults, so it stays plain ink on rice paper.

| Scene | Paper wash | Ink | Light | UI ink |
|---|---|---|---|---|
| Mountain lake | rice paper `#f2ecde` | cool grey → warm black | none | black |
| Pine grove | pale olive → gold → moss | sage green → deep forest green | low sun with rays (follows the session light), floating motes | deep green `rgb(24,40,24)` |
| Moon night | indigo → violet → near black | violet → indigo black | moon, its road on the water, lantern flames (brighter when the session is darker, they flicker), stars | gold `rgb(222,190,128)`, text in cream |

At night the bowl, the breathing ring, the ink rings and the brush underlines are painted in gold, like gold paint on indigo paper; the drawer becomes indigo. The seal stays vermilion in every scene. During a scene change the new palette grows with the new painting inside the ink bloom.

## 7. Typography

- **Brand, headings, body, cue:** Cormorant Garamond (light for the brand; italic for the cue, presets and hints).
- **Labels, status, phases, group titles:** Cormorant SC (small caps), wide letter spacing.
- **Inscription:** Ma Shan Zheng (brush script), vertical.
- All fonts come from Google Fonts under the SIL Open Font License.

## 8. Controls

![settings](img/ink-settings.jpg)

- **Play:** the vermilion seal with a carved play triangle or pause bars (白文). It tilts slightly on hover, like a stamp.
- **Presets, phases, scene names, Settings, buttons:** words on the paper; the chosen one is underlined with a brush stroke.
- **Sliders:** a dry brush line, inked up to the value; the thumb is an ink dot.
- **Fields:** no boxes, only an ink underline.
- **Drawer:** a sheet of the same paper with a dry brush stroke as its left edge. The scene thumbnails are small paintings made by the same code.

## 9. Motion rules

| Element | Cycle | Driver |
|---|---|---|
| Halo wash, breathing cue | 9 s, or the breathing pattern | CSS / breathing guide |
| Ensō | one stroke per breathing step | breathing guide |
| Ink rings (bowl and scene water) | 3–8 s | audio level |
| Mist | very slow horizontal drift | compositor time |
| Scene change | 3.2 s ink bloom | scene picker / preset |

With `prefers-reduced-motion` there are no rings, no mist drift and no bloom. With `prefers-reduced-motion` or *Eco mode* the scene is redrawn only every 2 s.

## 10. Technical notes

- `engine.js` (sound) is unchanged.
- `ink.js`: the brush engine (strokes with bristles, loaded strokes, ink masses, moss dots), landscape parts (mountains, texture strokes, cliff, pine, reed, ink rings), the WebGL2 rice-paper compositor (wet-ink bleed, edge pigment, paper fibres, mist, ink-bloom transition) and the seal. Adapted from Lemo-Opuscar's ink-wash demo (MIT License).
- `scenes.js`: the three paintings, the scene renderer, the bowl and its rings, the ensō and the painted UI marks.
- Each painting is painted once into canvases; per frame only the compositor runs, plus the rings. The scene renders at half resolution and at most 30 fps.
- Without WebGL2, a 2D fallback composites the same ink layers on flat paper.
- Classic scripts, no modules, so the page still works when opened as a file.
- The icons (`icons/`, `favicon.ico`) are the seal with a carved bowl, rendered from `Ink.seal(px, 'bowl')`.
