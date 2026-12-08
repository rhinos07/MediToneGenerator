# MediTone — Generative Meditation Music

MediTone generates endless, rhythm-free ambient music for yoga, meditation and relaxation.
All sound is synthesised in real time with the Web Audio API. There are no samples.

Open `index.html` in a browser (or serve the folder, e.g. with GitHub Pages) and press play.

## Sound layers

| Layer | What it does |
|---|---|
| Drone | Root and fifth. Always present. The filter and the level "breathe" at unrelated slow rates. |
| Pad | Four voices. Each voice moves on its own random schedule by a small step inside the mode (voice leading). There is no common chord change, so there is no hidden pulse. A quiet "halo" (octave and twelfth) goes only into the hall reverb. |
| Flutes | Bansuri and shakuhachi style. Legato phrases with pitched breath noise, onset chiff, delayed vibrato, glides and scoops. |
| Handpan | Modal synthesis (fundamental, octave, twelfth, slight beating). |
| Singing Bowls | Inharmonic partials with beating. Struck or rubbed. A bowl opens and closes each session. |
| Tanpura | Optional jawari-like drone plucks. Off by default. |
| Water (Ocean) | Pink noise with irregular wave swells (no periodic LFO). |
| Binaural | Optional. The carrier is tuned to the root. Use headphones. |

## Composition

- **Motifs:** Melodies come from a motif memory. The generator makes new motifs (step-wise random walk, phrases end on stable tones) or varies known motifs (transpose, new tail, augment, truncate, invert). This gives recognisable musical ideas instead of random notes.
- **Call and response:** A phrase can be answered by a second instrument, further away in the room.
- **Space:** Every phrase gets a depth plane (near / mid / far) and a stereo position. All planes share one long hall (≈ 9 s), a short room and an irregular stereo echo.
- **Session arc:** Density and brightness follow an arc over the session: *Arriving → Deepening → Stillness → Returning*. Finite sessions fade out at the end. "Endless" repeats the arc with variations.
- **Seed:** The same seed with the same settings gives the same piece.

## Design

The page is a Chinese ink-wash painting on rice paper: black ink in five tones and one vermilion seal, which is the play button. Every mark, from the mountains to the slider tracks, is painted in code with a brush engine (no photos, no image files). *Mountain lake* is plain black ink; *Pine grove* (green ink on a golden wash, low sun) and *Moon night* (indigo and violet, moon, floating lanterns, gold UI) use the same brush in colour. The style follows *Chinese Ink Wash* from [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar).

![MediTone, mountain lake](docs/img/ink-lake.jpg)

- **Scenes:** *Mountain lake* (default, the mountains mirror in the lake), *Pine grove*, *Moon night*. A new scene grows inside a spreading drop of ink.

| Pine grove | Moon night |
|---|---|
| ![Pine grove](docs/img/ink-grove.jpg) | ![Moon night](docs/img/ink-night.jpg) |
- **Ink follows the session:** pale and misty while arriving, clearest in stillness, fading into mist while returning.
- **Bowl:** painted in a few loaded strokes. Ink rings on the water (in the bowl, and on the lake) follow the audio level. Click the bowl to play or pause.
- **Presets:** *Lake Calm*, *Forest Calm*, *Deep Bowls*, *Water Breath*, *Sleep*. A preset sets mode, character, layer levels and scene. Key and seed stay.
- **Breathing guide:** the cue switches between *breathe in*, *hold* and *breathe out*. Bowl and a pale wash grow and sink with the breath, and an ensō is painted around the bowl during each step (in: a wet stroke, hold: a pale line, out: a dry stroke). Patterns: *Calm 4–6* (default), *4–7–8*, *Box 4–4–4–4*, *Off*. An optional soft bowl chime marks each in/out change (also when the tab is in the background). The chime is not part of the WAV export.
- **Audio & diagnostics** (settings drawer): *Audio buffer* Normal / Large 0.2 s (default) / Extra large 0.5 s. A larger buffer helps against stuttering; the browser may limit the value. The diagnostics show dropouts (browser count where supported, e.g. Chrome), latency, sample rate, active sound sources, main-thread stalls and scene frame rate. *Copy diagnostic report* puts all values on the clipboard.
- All other settings are in the **Settings** drawer.
- **Performance:** the scene renders at half resolution and max. 30 fps. *Eco mode* (settings → Scene) keeps the scene still and redraws it only every 2 s; use it on slow notebooks or on battery. `prefers-reduced-motion` uses the same still mode.

See `docs/design-concept.md` for the full concept.

## Controls

- **Session:** duration, mood/mode (Dorian, Aeolian, pentatonic, minor pentatonic, Lydian, Hijaz), key, seed.
- **Character:** *Movement* (how often pad voices shift, 0 = static drone), *Density* (how often melodies appear), *Space* (hall amount).
- **Sound Layers:** one level per layer. Far left = off.
- **Render WAV:** renders the session offline in the browser (max 20 min because of browser memory).

## Long renders without a browser

```bash
npm install node-web-audio-api
node tools/render.mjs session.wav --minutes 45 --seed lotus-108 --key D --mode dorian
```

Options: `--minutes`, `--seed`, `--key`, `--mode`, `--movement`, `--density`, `--reverb`, `--levels '{"tanpura":-12}'`.

## Files

- `index.html` — UI (layout, presets, settings drawer, breathing guide, export)
- `engine.js` — sound engine (runs in the browser and in Node)
- `ink.js` — ink-wash renderer: brush engine, landscape parts, WebGL2 rice-paper compositor, seal (adapted from Lemo-Opuscar, MIT License)
- `scenes.js` — the three ink paintings, the painted bowl, ink rings, breathing ensō and painted UI marks
- `tools/render.mjs` — command-line renderer
- `favicon.ico`, `icons/`, `manifest.webmanifest` — site icon (browser tab, home screen) and web app manifest
