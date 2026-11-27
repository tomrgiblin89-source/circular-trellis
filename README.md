# Circular Trellis — 3D Night View

A to-scale, interactive 3D night scene of a circular garden trellis: a brick patio inside a rubble-stone band, five white columns carrying a steel circular beam with 30 radial spokes and 60 pin LEDs, a curved grill counter, a firepit with six Adirondacks, a table for six, three brick sidewalks with benches, up-lit sculptures and a frog fountain, all in a woodland garden of azaleas, hydrangeas and mature trees.

**Open the live 3D view:** https://tomrgiblin89-source.github.io/circular-trellis/
(drag to orbit, pinch to zoom; buttons jump to Eye level, Sidewalk B, Overview, Plan and Fireside)

![Eye level from sidewalk B](renders/eye-level.jpg)

| Looking back up sidewalk B | Overview |
| --- | --- |
| ![Sidewalk B](renders/sidewalk-b.jpg) | ![Overview](renders/overview.jpg) |

## Names used in this project

- **Patio**: the paved circle (brown 4×8 brick inside an 18″ rubble stone band, 22′ across).
- **Columns**: the five white columns, standing on the centre of the stone band (20′-6″ diameter to their centreline).
- **Circular beam**: the 4×4 steel ring the columns carry, top at 104″.
- **Spokes**: the 30 radial trellis members, 42″ long, about 26″ on centre, each with a pin LED 4″ from both ends.
- **Sidewalks A, B, C**: A (46″) and B (48″, 44′ long, benches + sculptures + frog weir) are straight; C (36″) curves left on a 50′ radius.
- Columns are numbered C0–C4 counter-clockwise from the firepit column (C0 at 0°, C1 at 72°, C2 at 144°, C3 at 216°, C4 at 288°, plan angles seen from above).

## Change the design

Almost every dimension and position lives in **`src/config.js`** (the `SPEC` object, in inches and plan degrees):

| Setting | What it controls |
| --- | --- |
| `colR`, `nCols`, `beam`, `members`, `ledInset` | Column circle, circular beam, spokes, pin LED positions |
| `brickR`, `stoneR` | Brick field radius and outer edge of the rubble band |
| `counter` | Grill counter arc (start angle, span, inner/outer radius, height) |
| `firepit`, `adk` | Firepit position and the six Adirondack directions/distance |
| `table` | Dining table position, size and chair rotation |
| `walks` | Sidewalks A, B, C: angle, width, length, curve radius |

Lighting levels (pin LED candela, fire, moon, exposure, bloom) are in `LIGHT` at the top of `src/main.js`. Camera views are in `VIEWS` in the same file.

Then rebuild:

```bash
npm install
npm run build        # writes dist/index.html and docs/index.html
```

Commit and push; GitHub Pages republishes `docs/index.html` within a minute or two.

## Render still images (optional)

Needs Python with `playwright` and `pillow` (`pip install playwright pillow && playwright install chromium`):

```bash
python3 tools/render.py hero eye-level.png 1800 1200 2       # views: hero, walk, overview, plan, fireside
python3 tools/live.py screenshot.png                         # loads the interactive page like a phone and reports errors
```

`tools/rubble.py` regenerates the rubble-stone layout (`src/rubble.json`); `tools/layout_refine.py` re-checks furniture clearances.

## For another Claude

Clone this repo and read **[PROMPT.md](PROMPT.md)**: it is the complete written specification of the scene, down to every dimension, colour and light level. To make a change, edit `src/config.js` (or the module named in PROMPT.md), run `npm run build`, check a still with `tools/render.py`, and push.

## Notes

- The frog on the pondless weir at the end of sidewalk B is a generic stand-in at the specified 44″ height, not a reproduction of any artist's sculpture.
- The table sits about 10° counter-clockwise of its original spot so sidewalk C's entry stays clear, and the Adirondacks open toward the grill so the cook has room.
- Built with [three.js](https://threejs.org) r187; everything (including textures) is generated in code, so the page has no external files.

## Repository map

```
src/        scene source (config.js = the dimensions)
docs/       built single-file page served by GitHub Pages
renders/    still images
tools/      render, phone test, rubble layout and clearance scripts
PROMPT.md   full specification / recreation prompt
```
