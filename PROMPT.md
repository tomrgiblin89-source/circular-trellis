# Prompt — Recreate the Circular Trellis 3D Night View

This is the complete specification of the scene in this repository. If your Claude can read the repo, it does not need to rebuild from scratch: the source is in `src/` and the dimensions are in `src/config.js`. To recreate it elsewhere, paste everything from **Part 1** onward into a new Claude chat.

- Works best where Claude can run code and publish (Claude with code execution, or Claude Code). Without those, Claude can still write the HTML file to open in a browser.
- Names used throughout: the **patio** is the paved circle; **columns** carry the **circular beam**; the radial trellis members are **spokes**.
- The frog sculpture is a generic stand-in.

---

## Part 1 — Goal, deliverable and conventions

Build an interactive, to-scale 3D **night scene** of a circular garden trellis in a mature wooded back yard, as **one self-contained HTML page** I can open on a phone, orbit with touch, and share. Also render 3 high-quality still images (1800 × 1200) from the named camera views in Part 7. Model everything from the dimensions below; do not eyeball.

**Tech stack**

- three.js r187 (or the current release). Either bundle it inline with esbuild into one IIFE `<script>` (best: works offline and in strict sandboxes), or load it as ES modules from `https://cdn.jsdelivr.net/npm/three@0.187.0/` with an import map. Addons used: OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass, RoundedBoxGeometry, BufferGeometryUtils.mergeGeometries.
- No external images: generate every texture procedurally on `<canvas>` (brick, stone, ledgestone, granite, teak, bark, pine straw, leaf cards, blossoms, fern fronds, embers).
- Use a seeded RNG (mulberry32) for every random choice so the still renders and the live page match exactly.
- Merge static geometry per material (BufferGeometryUtils) and use InstancedMesh for foliage, so draw calls stay low on phones.
- If you can run code, render stills with headless Chrome via Playwright (`--use-angle=swiftshader --enable-unsafe-swiftshader`), 2× supersampled and downscaled with Lanczos. Read the stills back to check them before you show me.

**Units and coordinates**

- Scene units are metres; every dimension in this prompt is in **inches** unless marked. Use `IN = 0.0254`.
- Y is up. The patio centre is the origin; the patio surface is y = 0; the surrounding ground is at −0.6".
- **Plan angles** are degrees measured counter-clockwise when seen from above, starting from +X. A plan point at radius r, angle a is world `(r·cos a, 0, −r·sin a)`. Every "at N°" below uses this convention.
- To face furniture toward a target, build it with its front along local +Z and set `rotation.y = atan2(target.x − p.x, target.z − p.z)`.
- Column numbering: C0 at 0°, C1 at 72°, C2 at 144°, C3 at 216°, C4 at 288°. From the main eye-level view (looking along 144°), C4 is front-left, C0 front-right, C1 far right, C2 back centre, C3 far left.

## Part 2 — Patio, columns, circular beam, spokes, pin LEDs

The patio is 22' across: brown brick inside an 18" rubble stone band, with the five columns standing on the centre of that band.

| Element | Exact spec |
| --- | --- |
| Brick field | 4 × 8 brick pavers, 45° herringbone, out to r = 114" (9'-6"). Brownish palette (HSL hue 16–30°, sat 20–38 %, light 24–41 %), ±3 % lightness per brick, a few darker "flashed" ends, 1/8" grey-tan polymeric sand joints (#5b5247), chamfered edges in a bump map |
| Rubble band | 18" wide, r = 114" to 132" (outer edge = patio edge, 11'-0"). ~175 irregular fieldstones from a Lloyd-relaxed Voronoi of the annulus (3 relaxation passes, seeds ≥ 7.5" apart, mean stone ≈ 8–9"), each cell shrunk 0.3" for joints, extruded 1.6" with a 0.35" bevel, top ±0.1" random. Colours: 45 % buff/tan, 35 % grey-blue, 20 % rusty brown. Dark joint bed under the band |
| Columns | 5, centred on r = 123" (20'-6" dia to centreline) at 0°, 72°, 144°, 216°, 288°. Round tapered Tuscan columns, painted white (#f3f1ea, roughness 0.5): 12 × 12 × 2" plinth; torus base; shaft 9.1" dia at the bottom tapering (entasis from 30" up) to 7.9" at 92"; astragal; ovolo echinus; 11 × 11 × 2.5" abacus. Top of column = 100" |
| Circular beam | 4 × 4 steel tube bent to the column centreline radius (r = 121–125"), bottom 100", top 104". Satin black powder coat (#1d1e20, roughness 0.42) |
| Spokes | 30 radial members, 1.5" wide × 5.5" tall × 42" long, centred on the beam (r = 102" to 144"), sitting on the beam (y = 104–109.5"), every 12° — 25.8" on centre at the beam. Ends have a 3" × 2.5" angled cut on the bottom corner. White |
| Pin LEDs | 2 per spoke = 60. Centred under each spoke 4" from each end (r = 106" and 140"). Housing 0.9" dia × 0.4" bronze puck; lens 0.68" dia facing down, 2700 K warm white |

LED behaviour: narrow downlights (outer cone 48°, inner 14°), about 11 candela each. The lens is an emissive disc (colour (1.0, 0.82, 0.58) × 60, so it blooms). Add a soft additive point-sprite at each lens (min 2–3 px, world size 0.11 m) that fades when the camera is above the light, so the pins twinkle at any resolution.

## Part 3 — Grill counter, firepit, Adirondacks, dining table

The furniture layout was solved with collision checks so nothing overlaps and the three sidewalk entries stay clear; keep these exact positions.

**Grill counter**

- Curved 7' (84" measured on its centreline) counter, 36" high, 30" deep: inner face r = 101", back face r = 131" (flush with the patio edge). It spans plan angles **27.25° to 68.74°**, so its end abuts column C1 (72°) on the C0 side.
- Base: stacked ledgestone veneer (warm buff/tan rows 1.6–4.2" tall, stones 5–21" long, deep dark joints, bump map); curved inner and outer walls plus two flat end caps. Top: 1.25" polished dark speckled granite with 1.5" overhang and eased edge (roughness 0.16).
- 5-burner built-in grill, 40" wide, centred on the counter (48° plan), facing the patio centre: stainless control panel 40 × 9" with 5 knobs (each with a faint blue-white LED ring), rounded stainless hood 38.4" wide rising 16.5" above the counter with darker cast end caps and a tube handle on standoffs, and a pair of stainless access doors (2 × 15 × 20") with vertical pulls below. Brushed stainless: metalness 1, roughness ~0.58 with a streaked roughness map.

**Firepit**

- Centre at r = 48" on C0's radial (0°). Round stacked-stone wall 34" OD × 14.5" high (cool grey ledgestone), bluestone cap ring 37.2" OD / 25.2" ID × 1.7" thick, dark steel fire-ring insert, ember bed at 7" with glowing cracks, five charred logs criss-crossed with an emissive ember texture.

**Six Adirondack chairs** (white poly lumber, #f1efe9)

- Chair centres 56" from the firepit centre, each facing the pit, at directions (plan degrees measured from the pit centre): **29.4, 116.0, 161.1, 223.7, 272.1, 340.5**. The wide gap faces the grill so the cook has room; C0 sits in the gap between 340.5 and 29.4.
- Build from boards: sloped side stringers to the ground, front legs, 7 seat slats, 7 fanned back slats reclined 22° (centre slat tallest, arched tops, 36.5"), two back crossbars, broad flat arms at 22.3", arm brackets. Footprint about 31" wide × 33" deep.

**Dining set**

- 60" round table, centre at r = 57.8", **190.4°**. Teak top 1.25" thick at 29.5" with a rounded edge; dark bronze aluminium apron and four square legs (#3b3027).
- Six armchairs, chair centres 37" from the table centre at plan directions 60°, 120°, 180°, 240°, 300°, 360° from the table centre, each facing it. Dark bronze frames, cream cushions (#e7e0d0): seat cushion 19.4 × 3.6 × 19.2", back cushion tilted 9°, arms at 24.6".

Check after building: footprints (Adirondack 31 × 33", dining chair 22 × 24") must not overlap each other, the counter, a 24"-deep cook zone in front of the grill, the column plinths, or the sidewalk entry landings (Part 4).

## Part 4 — Sidewalks A, B, C and the garden pieces

Three brick sidewalks lead radially into the patio. Each starts exactly on the patio's outer circle (r = 132"), with its first edge clipped to that circle so there is no gap or overlap.

**Brick for all walks:** the same brown 4 × 8 brick in a seamless 64" × 64" 90°-herringbone tile (period 16"), mapped at 45° with u = (s + t) / (64√2) and v = (s − t) / (64√2), where s is the distance along the walk and t the offset across it (inches).

| Walk | Where | Width | Shape and length |
| --- | --- | --- | --- |
| A | Centred on 252° (between C3 and C4, the left forefront pair) | 46" | Straight, radial, 30' (placeholder — no destination given) |
| B | Centred on 324° (between C4 and C0, the forefront pair) | 48" | Straight, radial, 44' (to 660" from centre) |
| C | Centred on 204°, its left edge about 2" from C3's plinth on C3's back side | 36" | Starts radial, then curves LEFT (counter-clockwise as you walk away) on a 50' (600") radius for 60' of arc, about 69° of turn. Build as a ribbon mesh, 160 segments |

**Along sidewalk B** (positions measured from the patio centre along B's axis; "left" = left when walking away from the patio):

- **Benches:** two, equally spaced at 308" and 484", on the left. Each sits on a 78" × 32" brick pad built into the walk's left edge. Bench: 60" teak garden bench (seat 17.4", 5 seat slats, 11 back slats tilted back, arms at 25.8"), its centre 39.5" from the walk centreline, facing the walk. Azaleas behind and beside both benches.
- **Sculptures:** two, opposite the benches (at 308" and 484") on the right, each standing in a bowed niche cut into the walk's right edge. The niche is a circular segment, chord 84" along the edge and 34" deep (radius 42.9"). The sculpture's centre is 38" right of centreline, so the apex of the bow is 20" behind it.
- **Sculpture design** (original abstract form, 58" overall): a 14 × 14 × 6" dark stone plinth carrying a 52" bronze column of square section, 9" at the base tapering to 4.2" at the top and twisted 270° over its height. Bronze #a47a4a, metalness 1, roughness 0.3.
- **Uplights:** one in-ground well light per sculpture, 6.4" dia, set in the niche 13" in front of the sculpture (toward the walk). Warm spotlight #ffe2b8, ~9 candela, 23° half-angle, penumbra 0.55, aimed at the sculpture 34" up. Visible emissive lens.
- **Ferns:** a mass behind and beside each sculpture: about 13 ferns per sculpture within ±75" along the walk and 4–76" behind the niche, never on paving, at least 19" apart. Each fern has 13–18 arching fronds 0.62–0.9 m long (bent strip geometry, alpha frond texture, greens varied per frond).
- **Frog and weir at the end:** a pedestal centred on B's axis 40" past the end of the walk (700" from centre), 44" dia × 12" tall, dark cast stone #3c3e41. It is a pondless weir: a thin reflective water film on top, an animated translucent water sheet spilling over the whole rim (additive shader with falling streaks), and ~720 river rocks (r 23.5–38.5") covering the hidden basin. On top, a 44"-tall seated frog, a **generic stand-in** (body, broad flat head, side-set eyes, haunches, front legs, webbed feet from ellipsoids), verdigris bronze #5f6c4c, facing the patio. A small warm spot (~4 cd, 38°) from 36" in front, aimed up at it, so it reads at night.

## Part 5 — Azaleas, hydrangeas, forest, ground and sky

There is no lawn: the patio sits in a woodland garden carpeted with azaleas and hydrangeas, inside a forest of mature trees, under a moonlit sky.

**Ground:** pine-straw / leaf-litter forest floor everywhere (procedural texture of thin reddish-brown needles and fallen leaves, 1.4 m tile, slight colour variation, gentle undulation beyond 14 m).

**Azaleas and hydrangeas as ground cover** around every non-paved area near the hardscape:

- Place shrubs by dart-throwing anywhere 14" to 112" from paving (patio, walks, pads, niches, weir). Keep them out of fern masses, tree trunks and camera standing spots. Spacing is 0.8 × the sum of neighbouring radii.
- Group them in drifts with a low-frequency noise field (azalea where noise > 0.05, otherwise hydrangea); always azaleas within 110" of a bench.
- **Azalea:** mound radius 16–23", height ≈ 0.85 × radius; small dark-leaf cards plus white blossom-cluster cards on the outer shell, tinted one colour per shrub: #e0569a, #c81d6b, #f07a6a, #f4ede8, #f3a3c7, #d94c8a.
- **Hydrangea:** mound radius 19–26"; broad-leaf cards plus 9–15 slightly lumpy sphere flower heads (radius 0.07–0.105 m, floret texture), tinted per shrub: #6d8de0, #7f8fe6, #9a90df, #f0f0f6, #6a9ad8, #b9a3e3.

**Forest:**

- Three mature trees with trunks 5.5 m from the patio centre, about 60" beyond the spoke ends: oak at 95° (15.5 m tall, crown radius 5.2 m), oak at 175° (16.5 m, 5.6 m), maple at 232° (14.5 m, 5.0 m). Keep their leaf clusters above 4.2 m so the canopies overhang the trellis without touching it.
- Surrounding forest on a jittered 5.8 m grid between 7 and 27 m from centre: 25 % evergreens (cones of needle cards, 13–19 m), the rest oaks and maples 13–18 m tall with 4.2–5.8 m crowns.
- Keep trunks at least 2 m from paving and out of the three camera sightlines (Part 7). Leave a clearing in the direction of the moon from the eye-level view so the moon shows between canopies.
- Distant tree line: 90 large-card "puffs" 28–42 m out, kept low (5–8 m) within ±12° of 140° (the moon gap), plus a dark understorey ring at 33 m that closes the horizon.
- Tree construction: tapered trunk with root flare; 4–6 limbs 22–52° from vertical, each with 2 sub-branches; leaf clusters at limb ends, mid-limb and crown. Use instanced alpha-tested leaf cards (0.7–0.8 m, oak and maple leaf textures drawn on canvas) facing outward from each cluster centre, with per-instance colour and alpha-tested shadows.

**Sky:** a back-faced sphere with a shader: zenith (0.0016, 0.0034, 0.010) and horizon (0.012, 0.020, 0.042), both × 5 in linear light, a faint horizon glow, a bluish moon-lit halo, the **moon visible at azimuth 140°, elevation 12°** (0.6° disc, brightness 6, blooms), and hashed stars that fade near the horizon and the moon. Exponential fog in the horizon colour (× 4.5), density 0.014.

## Part 6 — Lighting, fire and the night look

The mood is a moonlit night lit mainly by the warm pin LEDs and the fire. Physically based lighting (three.js defaults: intensities in candela/lux, decay 2), ACES Filmic tone mapping, **exposure 0.5** (0.62 for the overview still).

**Pin LEDs (60 lights, cheap on phones).** Don't create 60 SpotLights. Patch every MeshStandardMaterial near the patio with `onBeforeCompile`:

1. Add `uniform vec3 uLedPos[60]; uniform vec3 uLedColor; uniform vec2 uLedCone;` after `#include <common>`.
2. After `#include <lights_fragment_end>`, loop over the LEDs: transform each position with `viewMatrix`, take `Lv = lp − geometryPosition`, `d2 = max(dot(Lv, Lv), 0.0025)`, skip if `d2 > 64`, `L = normalize(Lv)`, `spot = smoothstep(cos 48°, cos 14°, dot(−L, downInView))`.
3. Fill an `IncidentLight` with `color = uLedColor · spot / d2` and `direction = L`, then call `RE_Direct(light, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight)`. That gives correct diffuse and specular, without shadows.
4. `uLedColor` = #ffd49a × 11 cd. Give each patched material a `customProgramCacheKey`. Leave far foliage unpatched.
5. In the live (phone) view, don't run that loop on the ground. Pre-compute the LED irradiance on a 14 × 14 m ground square into a 288² half-float DataTexture, and use it as `lightMap` (uv1 from world x/z) on the brick, stone, walk and ground materials.

**Fire.**

- Light: PointLight #ff8a3c, ≈ 47 cd (0.85 × 55), range 7 m, 27" above the pit, cube shadow map 2048 with PCF radius 7. Add an unshadowed fill of ≈ 16.5 cd at 42". In the live view, flicker the intensity (0.86 + 0.08 sin 9.1t + 0.05 sin 15.7t + 0.04 sin 23.3t).
- Flames: 9 cylindrical billboards with an fbm flame shader. Domain-warp x by noise that grows with height, a gaussian body narrowing from 0.78 to 0.10, noise erosion into tongues, and a colour ramp dark red → orange → yellow-orange → pale yellow. Additive, no depth write.
- Flame planes in inches [x, z, base y, width, height]: [0,0,9,16,38], [−6,1.5,9.5,11,28], [6,−1,9.5,12,31], [1.5,5,10,10,22], [−1.5,−5,10,10,25], [0,0,9,27,14] (at 0.55 intensity), [−4,4,10.5,8,18], [4.5,−4,10.5,8,20], [−1,0.5,10,8,44].
- Also: 70 additive spark points rising up to 1.6 m, and a 1.9 m additive orange glow sprite at 22".

**Moon and ambient.** DirectionalLight #9fb4ff at 2.6 lux from azimuth 150°, elevation 28°. That's deliberately higher than the visible moon so the yard reads. Shadow map 4096 (still) / 2048 (live), ortho ±26 m, PCF radius 3. Environment map: PMREM of a tiny scene (the sky × 1.4, a near-black ground, two warm emissive rings at the two LED radii, a warm sphere at the fire), `scene.environmentIntensity = 1.6`.

**Post-processing.** EffectComposer: RenderPass into a HalfFloat target with MSAA 4 → UnrealBloomPass (strength 0.4, radius 0.35, threshold 2.5 on linear HDR, so only lenses, flames and the moon bloom) → vignette ShaderPass (strength 0.55) → OutputPass. Shadows: PCF, `shadowMap.autoUpdate = false`, render once after building (the scene is static).

## Part 7 — Views, interactive viewer, performance and checks

Deliver one page that opens on the eye-level view with a flickering fire. It should have five one-tap camera views, run smoothly on a phone, and be backed by three still renders.

**Camera views** (positions in metres unless noted; "along B" means inches along sidewalk B's axis from the patio centre, "right" = right when walking away from the patio):

| View | Camera | Looks at | Vertical FOV |
| --- | --- | --- | --- |
| Eye level (opening view, still #1) | Standing on sidewalk B, 433" along B, 10" right of centreline, 1.70 m high | (0, 1.38, 0) | 36° |
| Sidewalk B (still #2) | 810" along B, just beyond the frog, 2.9 m high (sees over the frog) | (0, 1.10, 0) | 31° |
| Overview (still #3) | Plan point 18.5 m at 284°, 10 m high | Plan point 2.5 m at 250°, ground level | 46° |
| Plan | 44 m straight above plan point 4 m at 280° (tiny offset toward 324° so B points down-screen) | Same point, ground | 40° |
| Fireside | 1.5 m from the pit centre toward 272°, 1.05 m high (a seated Adirondack eye) | Grill centre (r = 101", 48°), 1.0 m | 62° |

Keep the forest out of each still's sightline: remove trees whose trunks are within 3.2 m (eye level), 2.6 m (sidewalk B) or 8.5 m (overview) of the line from the camera to its target. Remove plants within 60" of a camera's standing spot.

**Viewer UI**

- Full-screen canvas with a dark background (#04060b). Top-left caption: "Circular trellis · night", then "Patio 22′ Ø · 18″ rubble band · 5 columns on the band (20′-6″ Ø)" and "4×4 circular beam at 104″ · 30 spokes ≈26″ o.c. · 60 pin LEDs". Top-right hint: "Drag to orbit · pinch to zoom".
- Bottom-centre pill of buttons: Eye level, Sidewalk B, Overview, Plan, Fireside. Each flies the camera there over 1.4 s with cubic easing; the active button is highlighted.
- OrbitControls with damping 0.08, distance 1.5–30 m, max polar angle 88°. Respect `env(safe-area-inset-*)`. Show a "Building the scene…" message until the first frame.
- On tall phone screens, widen the vertical FOV so horizontal coverage matches the 3:2 design frame, capped at 76°.
- Hide tree canopies when the camera is above 30 m (Plan view), so the layout reads from overhead.

**Mobile performance (live page) vs. stills**

| Setting | Live page | Stills |
| --- | --- | --- |
| Pixel ratio | min(DPR, 1.5); drop by 20 % (floor 0.75) while frames average > 45 ms | 1, rendered 2× and downsampled |
| Brick texture | 2048² | 4096² |
| Tree leaf density | low (about 40 % of stills) | full |
| Shrub leaf density | 300 per m² factor, no shrub shadows | 520, shadows on |
| Fire / moon shadow maps | 1024 / 2048 | 2048 / 4096 |
| LEDs on the ground | baked light map | per-pixel shader loop |

**Deliverables**

1. The single HTML page, published as an artifact titled "Circular Trellis — 3D Night View" (or saved as `index.html` if you can't publish). It must not need any network access except optional CDN scripts.
2. Three 1800 × 1200 JPEG stills: Eye level, Sidewalk B, Overview.

**Checks before you hand it over**

- [ ] Columns at r = 123" on 72° spacing; beam top 104"; 30 spokes 42" long at 25.8" o.c.; 60 LEDs 4" from the spoke ends.
- [ ] Brick to 114", rubble band 114–132"; walks 46" / 48" / 36" wide; B is 44' with benches and sculptures at 308" and 484" and the niche apex 20" behind each sculpture.
- [ ] Counter spans 27.25–68.74° and abuts C1; firepit at r = 48" on 0°; table at r = 57.8", 190.4°; no footprint overlaps (run a 2D polygon check).
- [ ] Look at every still: fire visible between the Adirondacks, the moon visible between canopies in the eye-level view, no camera inside foliage, no black frames, no console errors in the live page.
