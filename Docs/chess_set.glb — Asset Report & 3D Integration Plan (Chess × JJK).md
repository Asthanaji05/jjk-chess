# chess\_set.glb — Asset Report & 3D Integration Plan

**Project:** Chess × JJK · **Asset:** `chess_set.glb` · **Prepared from:** direct inspection of the GLB file (geometry, nodes, materials, world-space bounds)

## Preparation run

A prepared candidate now exists at `src/assets/chess_pieces.glb`. It contains 12 named light/dark piece nodes, 11 unique geometries, and 23,364 unique triangles in about 1.23 MB. The pieces are centered at their bases and scaled to one unit per board square; nodes are laid out in two preview rows and still need to be placed from game state before integration. The original source asset was left unchanged.

The supplied prep script needed two compatibility adjustments for this file: skip non-piece board meshes before checking for mirrored transforms, and compare duplicate meshes without assuming their vertex counts are identical.

## 1. Summary

`chess_set.glb` is a clean, untextured, flat-colour 3D chess set: one board and 32 pieces (16 light, 16 dark), about 65,500 triangles in a 4.9 MB file. It is a good base for an **optional 3D board view** of the game, but it is not game-ready as delivered. Five things need fixing first:

- The 8 pawns of each colour are merged into one mesh each.
- Every piece's origin is the scene origin, not its own base.
- It is heavier than a web game needs.
- The board squares are pure white and pure black.
- It is licensed CC-BY-4.0, so it needs visible credit.

None of these is a blocker. The pawn split is mechanical (verified below), and the rest is a one-off preparation script.

**Recommendation:** keep the current 2D board as the default (it is the fastest and works best on phones), and add a **"3D view" toggle** that renders the same game state with this set. Use the 3D scene for the cinematic moments (domain casts, signature beams, checkmate) where it pays off most.

## 2. File facts

| Property | Value |
| --- | --- |
| Format | glTF 2.0 binary (GLB), no required extensions, no compression |
| File size | 4,913,884 bytes (4.9 MB) |
| Author / title | "Chess Set" by MSEECS 298 on Sketchfab (exported with Sketchfab 16.82.0) |
| Source | https://sketchfab.com/3d-models/chess-set-7f595dbb58cb409bbb893ad36a00381f |
| **License** | **CC-BY-4.0** (attribution required; changes must be indicated) |
| Scene | 1 scene, 43 nodes, 21 meshes, 5 materials |
| Textures / images | **0** (all colour comes from flat material colours) |
| Animations / skins | **0** (static geometry only) |
| Triangles | 65,504 total (32,240 per side, 1,024 for the board) |
| UVs | Present on every mesh, but unused (no textures) |
| Material settings | All 5 materials are double-sided, non-metallic, roughness about 0.78 to 1.0 |

## 3. Coordinate system and scale

The file stores a 90-degree rotation and a 0.01 scale on its root nodes. In world space (after those transforms):

- **Y is up.** The playing surface is at **y = 3.969**, and every piece stands on that plane.
- The **square size is about 3.107 units** (the playing area is 24.857 units wide).
- Square centres on the files run x = −9.316 to 12.43. Light pieces sit at low z (about 3 to 8) and dark pieces at high z (about 22 to 27).
- The outer frame is 27.9 units wide and 2.3 units tall.
- Units are arbitrary. Normalise so 1 square = 1 unit, then 1 unit = 1 square everywhere in the code.

## 4. What is in the file

### 4.1 Board (3 meshes, 1,024 triangles)

| Mesh | Material | Purpose |
| --- | --- | --- |
| `Cube_Material.004_0` | dark red `#52000D` | Frame and border (768 triangles) |
| `Cube_Material_0` | white `#FFFFFF` | The 32 "white" squares (128 triangles) |
| `Cube_Material.001_0` | black `#000000` | The 32 "black" squares (128 triangles) |

The squares are separate flat geometry per colour, so they can be recoloured freely (for example to the game's green and beige, or a dark theme).

### 4.2 Pieces (18 meshes + 2 sets of merged pawns)

Light pieces use `Material.002` (**`#DFE7B5`**, a cream-green). Dark pieces use `Material.003` (**`#1F0D02`**, a very dark brown). Sizes are world units; one square is 3.107.

| Piece | Light mesh(es) | Dark mesh(es) | Triangles each | Height | Notes |
| --- | --- | --- | --- | --- | --- |
| Pawn | `Cylinder.001` (all 8 merged) | `Cylinder.004` (all 8 merged) | 1,852 | 4.43 | Needs splitting (section 5.1) |
| Rook | `Cylinder.002`, `.013` | `Cylinder.005`, `.009` | 2,844 | 6.08 | Separate meshes |
| Knight | `Cylinder.011`, `.012` | `Cylinder.007`, `.008` | 1,426 | 6.00 | Separate meshes, 2.28 deep |
| Bishop | `Cylinder.003`, `.014` | `Cylinder.006`, `.010` | 1,790 | 6.99 | Separate meshes |
| Queen | `Sphere.001` | `Sphere.002` | 3,068 | 7.92 | Single mesh |
| King | `Sphere.004` | `Sphere.003` | 2,236 | 8.55 | Single mesh |

The piece heights give a clear silhouette ladder (pawn < rook ≈ knight < bishop < queen < king), which reads well from a 3/4 camera.

## 5. Issues to fix before using it

### 5.1 Pawns are merged (verified, easy fix)

Each colour's 8 pawns are one mesh of 14,816 triangles. Clustering triangles by their centre x-position splits it into **exactly 8 groups of 1,852 triangles each**, at the 8 file positions (x ≈ −9.38, −6.26, −3.14, −0.02, 3.10, 6.22, 9.34, 12.46). The split is therefore clean and can be done by script.

### 5.2 Pieces are baked at their start positions

Every piece is stored at its starting square, with its origin at the scene origin and not at its base centre. To move a piece in code the origin must be at the middle of its base. The prep script re-centres each piece at (0, 0, 0) with its base on y = 0.

### 5.3 King and queen positions are not standard

As stored, the dark queen and dark king stand on the opposite files from the light ones (the set is arranged by rotation, not reflection). This does **not matter for us**, because the game places every piece from its own board data. But do not use the baked positions as the starting layout.

### 5.4 Weight

65,504 triangles and 4.9 MB is heavy for a single-file web game. A rough web budget is about 20,000 to 30,000 triangles and under 1 MB for the pieces. Pieces share geometry (only 6 distinct shapes per colour), so only about 6 shapes need to ship, not 32.

### 5.5 Materials

All five are flat colours with double-sided rendering, which is unnecessary for closed solids and costs performance. They can be set to single-sided. Colours are easy to override at runtime, which suits sorcerer tinting.

### 5.6 Licence and credit

CC-BY-4.0 allows commercial and derivative use, **provided the author is credited and changes are indicated**. A line like *"Chess Set" by MSEECS 298 (Sketchfab, CC-BY-4.0), modified: pieces split and re-centred* must appear in the game, for example in the Rules panel footer.

### 5.7 Things not yet checked

- Knight facing direction (whether both colours face their opponent). It can be confirmed in a viewer, and fixed with a 180-degree turn if needed.
- Visual quality up close. The pieces are plain turned-wood style, not stylised, so sorcerer pieces will rely on effects and badges for identity.

## 6. Ways to use it in the game

| Option | What it is | Effort | Best for | Risks |
| --- | --- | --- | --- | --- |
| **A. 3D board view (recommended)** | Optional WebGL board with these pieces, same game logic | Medium to large | Showpiece mode, cinematic domains and beams | Mobile performance, drag precision, file size |
| **B. Pre-rendered 2D sprites** | Render the 12 piece types to PNG at a 3/4 angle and use them on the flat board | Small to medium | Making the 2D board look richer with no WebGL | Needs a render step outside the browser or a baking page |
| **C. Cinematic backdrop only** | Use the 3D scene just for domain cast, victory and onboarding backdrops | Small | Biggest wow for least work | Two visual styles in one game |

A sensible order is **C first** (cheapest proof the pipeline works), then **A**, with **B** as a fallback for devices that cannot run WebGL well.

## 7. Plan for the 3D view (Option A)

### 7.1 Tech and limits

- **Library:** three.js, loaded from jsdelivr or cdnjs and pinned to an exact version (for example r128). Published pages can only load scripts from those hosts, so no other CDN.
- **Loading the model:** embed the prepared GLB as base64 inside the single HTML file and parse it with `GLTFLoader.parse()`. Do not `fetch()` an external file.
- **Avoid Draco:** it needs workers and extra files. Reduce triangle count instead.
- **Size:** a decimated pieces-only GLB of under 1 MB becomes under 1.4 MB as base64. The original 4.9 MB would become 6.6 MB, which still fits the 16 MB page limit but loads slowly.

### 7.2 Mapping the game to the scene

The game logic stays untouched. A new `view3d` layer reads the same state (`S.b`, `S.zones`, `S.fx`, `S.sfx`, `S.anim`) after each `render()`.

- **Board square to world position:** with `file = i & 7` and `row = i >> 3` (row 0 is rank 8), use `x = (file − 3.5) * s` and `z = (row − 3.5) * s`. With the default camera on the +z side, a-to-h reads left to right with White nearest.
- **Piece identity:** give every piece an id at game start so the scene can tween it from its previous square. The existing `S.anim` already carries `from` and `to`.
- **Colours:** keep one geometry per piece type and two materials (light and dark), cloned per piece when a sorcerer overrides them.

### 7.3 Interaction

- **Select and move:** raycast from the pointer to the squares and pieces. Click a piece, then a highlighted square, as now.
- **Drag:** intersect the pointer ray with the board plane (y = piece base) and lift the piece slightly while dragging. Drop uses the same legality check as the 2D board.
- **Legal moves:** glowing discs on squares, red rings on captures, a gold glow on the selected square and a cyan tint on the last move, matching the 2D board.
- **Camera:** a fixed 3/4 view with a small orbit range, plus a button for top-down. A top-down default is advisable on phones.

### 7.4 Animations

| Event | 3D treatment |
| --- | --- |
| Move | Arc over 250 ms, with a small lift and settle |
| Capture | Captured piece shrinks and fades, with a small spark burst |
| Promotion | Pawn swaps for a queen with a flash |
| Check | Pulsing red ring on the king's square |
| Checkmate | The mated king stays lit, the rest dim and desaturate |
| RCT regeneration | Ghost piece fades in on the home square, then solidifies |

### 7.5 Sorcerer and effect visuals

The set is plain on purpose, so identity comes from effects layered on top.

- **Summoned sorcerer:** emissive tint in the sorcerer's colour, a rotating aura ring at the base, a small floating portrait or crest badge facing the camera, and a countdown ring for plies left.
- **Domain cast:** the 3x3 zone becomes a glowing, pulsing plane in the sorcerer's colour. The camera pushes in briefly and the board shakes, using the existing hero overlay for the title.
- **Signature moves:** line attacks as beam meshes along the board, push and pull as streaks, boogie woogie as a swap flash, and buffs as expanding rings.
- **Status marks:** frozen pieces get a blue translucent shell and frost sprite, immortal pieces a gold shell, marked pieces a skull sprite, and temporary pieces a see-through look.
- **Hidden weapons:** a gold crossed-swords sprite, shown only once revealed.

### 7.6 Quality and performance targets

- 60 fps on a mid-range laptop and 30 fps on a mid-range phone.
- One directional light with a 1024 shadow map, a soft hemisphere light, and a pixel ratio capped at 2.
- Under 30,000 triangles on screen. Piece geometries are shared, so draw calls stay low.
- Respect reduced-motion settings (skip shake and camera moves).

## 8. Asset preparation pipeline

A one-off script (Python with numpy, or gltf-transform) turns this file into `chess_pieces.glb`:

1. Read the world-space geometry (apply the root 0.01 scale and rotation).
2. Split each colour's pawn mesh into 8 pawns by triangle centre x.
3. Re-centre each piece so its origin is at the middle of its base, with the base on y = 0.
4. Scale so one square equals 1.0 unit.
5. Name nodes consistently (`white_pawn`, `black_knight`, and so on) and keep one mesh per piece type and colour.
6. Drop the board and rebuild it in code (cheaper, and it matches the game's themes).
7. Optionally decimate to about 400 to 1,000 triangles per piece (rotationally symmetric pieces survive heavy decimation well) and merge normals.
8. Set materials single-sided and export without compression.

**Alternative:** pieces such as pawn, rook, bishop, queen and king are bodies of revolution, so their profiles can be extracted and rebuilt in the browser as lathe geometry at any detail level. That would cost only a few KB, and only the knight would need a stored mesh.

## 9. Milestones

| Step | Deliverable | Rough effort |
| --- | --- | --- |
| M0 | Prep script and `chess_pieces.glb` (split, re-centred, scaled, under 1 MB) | Small |
| M1 | Static 3D board in a toggleable view, drawing the current position | Small to medium |
| M2 | Click and drag interaction, legal-move markers, check and last-move cues | Medium |
| M3 | Move, capture, promotion and regeneration animations | Medium |
| M4 | Sorcerer visuals (tint, aura, badge, timer ring) and status effects | Medium |
| M5 | Domain zone, signature beams, cinematic camera, checkmate finish | Medium to large |
| M6 | Performance pass, phone fallback to 2D or top-down, credits line | Small |

## 10. Risks and open questions

- **Phones:** WebGL plus shadows can drop frames on older devices. Keep the 2D board as the default and the fallback.
- **File size and load time:** acceptable only after the prep step (section 8).
- **Style clash:** these pieces are neutral and wooden, while the game has a flat chess.com look and a dark "cursed" theme. The pieces can be recoloured per theme, but the board frame colour may need changing.
- **Drag precision in 3D:** pointer-to-square mapping is harder at a tilt. A top-down option fixes it.
- **Decisions needed from you:**
  1. Should 3D be an optional toggle (recommended) or replace the 2D board?
  2. Should the pieces be recoloured to match each theme (cream/green or dark/purple)?
  3. Is it fine to credit the author in the Rules panel footer, as the licence requires?
  4. Start with the cinematic backdrop (Option C) or go straight to the full board (Option A)?

## Appendix — Raw numbers

- World extents of the whole set: board frame x −12.4 to 15.5, z 1.2 to 29.1, y 1.68 to 3.99; piece tops reach y = 12.5 (king).
- Light pawns: base y = 3.969, height 4.427, each 2.0 wide.
- Per-side triangles: pawns 14,816; rooks 5,688; bishops 3,580; knights 2,852; queen 3,068; king 2,236; total 32,240.
- Materials: board frame `#52000D` (roughness 0.996), board squares `#FFFFFF` and `#000000`, light pieces `#DFE7B5` (roughness 0.83), dark pieces `#1F0D02` (roughness 0.999). Colours are converted from the file's linear values and are approximate.
