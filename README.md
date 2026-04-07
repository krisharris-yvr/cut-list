# CutList

A 3D miter saw cut list manager with motorized fence control, wall framing calculator, and room builder.

Built for workshop use on touchscreens (Raspberry Pi kiosk) or any browser. Designed to eventually control a NEMA 23 stepper motor for automated fence positioning.

## Features

### Cut List Manager (`index.html`)
- **3D miter saw visualization** — real DeWalt DWS727 CAD model (STEP → GLB) with turntable, tilt, arm chop, and blade spin animations
- **Compound miter saw controls** — miter angle (-60° to +60°), bevel/tilt, slide
- **Wood piece visualization** — 8ft stock with fence stop, laser cut line, angled offcut (red) using clipping planes
- **Material sizes** — 1x2, 1x4, 2x2, 2x4, 2x6, 2x8, 4x4, 4x6, custom with actual planed dimensions
- **Multiple projects** — create, rename, switch between cut list projects
- **Cut optimizer** — least waste, balanced, as-entered, fewest fence moves strategies with cost analysis
- **CSV import/export** — per-project or all projects
- **On-screen numpad** — for touchscreen use without keyboard
- **Light/dark theme** — Tesla-inspired UI
- **Motor control** — simulated stepper motor with homing wizard, calibration, and fence position tracking
- **Edge clean** — one-click 90° square trim for cleaning up angled cuts
- **Celebration animation** — confetti when you complete a cut list

### Saw Setup Tool (`identify.html`)
- **Component identifier** — click/box-select parts of the 3D saw model to assign groups (turntable, tilt, arm, blade, guard)
- **Axis testing** — sliders for each movement axis with real-time preview
- **Pivot points** — click surfaces to set rotation pivots
- **Color customization** — change part colors and metalness/roughness
- **Laser plane setup** — click blade face to set cut projection
- **Reference points** — blade contact, fence face, table surface, angle label positions
- **Auto-save** — all settings persist in localStorage and export to JSON config

### Wall Framer (`framer.html`)
- **Visual wall framing** — color-coded studs, plates, headers, king studs, trimmers, cripples
- **Doors and windows** — proper rough opening framing with split trimmers for windows
- **Tall wall compliance** — NBC/Saskatoon Building Standards with horizontal blocking at required spacing
- **Drag to reposition** — drag doors/windows on the wall, collision detection
- **Double-click to edit** — inline editing of opening dimensions
- **OC dimensions** — on-center measurements between all studs
- **Print/PDF** — line-art wall drawing with numbered cut list
- **Send to CutList** — generates a project with all framing cuts
- **Interior/exterior wall types** — different blocking requirements

### 3D Room Builder (`builder.html`)
- **Drag and snap walls** — walls snap to corners and endpoints
- **Rotate 90°** — click to rotate walls in place
- **Floor plan view** — orthographic top-down with pan/zoom
- **Quick structures** — rectangle and L-shape with dimension prompts
- **Interior/exterior dimensions** — wall depth automatically calculated
- **Material selection** — 2x4, 2x6, 2x8 with correct wall depths
- **Overlap detection** — walls can't overlap (SAT collision detection)
- **Wall color palette** — each wall gets a distinct wood tone
- **Double top plate overlap** — extends past corners for structural ties
- **Add doors/windows** — in 3D, with proper framing
- **Real-time sync** — edit a wall in the framer, changes appear in the builder live via BroadcastChannel

## Architecture

```
index.html          — Main cut list app (Three.js + vanilla JS)
identify.html       — Saw model setup/configuration tool
framer.html         — 2D wall framing calculator
builder.html        — 3D room/structure builder
saw_config.json     — Saw component groups, axes, pivots, colors
miter_saw_step.glb  — 3D saw model (converted from STEP via occt-import-js)
miter_saw.glb       — Original Sketchfab model (6400+ parts)
step_to_glb.mjs     — STEP to GLB converter script
grab_config.html    — Utility to extract config from localStorage
```

All pages are standalone HTML files with inline CSS/JS. No build step required — just serve with any HTTP server.

## Running

```bash
cd cut-list
python3 -m http.server 8765
# Open http://localhost:8765
```

Or any static file server. The GLB models require HTTP serving (won't work from `file://`).

## Hardware (for motorized fence)

Designed for eventual integration with:
- **Raspberry Pi 5** + 10" touchscreen (kiosk mode)
- **ESP32** motor controller (WebSocket communication)
- **NEMA 23 closed-loop stepper** (iHSS57 or Leadshine CL57T)
- **Ball screw** (SFU1605) or belt drive for linear motion
- **Mean Well** CSA/UL-listed power supply
- **Inductive proximity sensor** for homing

All electrical components pre-certified (FCC/IC/CSA/CE) for simplified compliance path.

## Tech Stack

- **Three.js** — 3D rendering (v0.160)
- **Vanilla JS** — no framework, no build tools
- **CSS custom properties** — light/dark theming
- **localStorage** — persistent storage for cuts, projects, motor config
- **BroadcastChannel** — real-time sync between framer and builder
- **Canvas 2D** — wall framing visualization and PDF generation
- **Web Audio** — (planned) motor movement sounds

## Stable Versions

- `stable-v1` — Initial working cut list with 3D saw
- `stable-v2` — Material sizes, angled offcuts, dark mode
- `stable-v3` — Wall framer, 3D room builder, motor control

## License

MIT
