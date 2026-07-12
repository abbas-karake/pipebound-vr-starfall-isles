# Pipebound VR: Starfall Isles

An original browser-based 3D platform adventure for desktop and Meta Quest 3. Guide the articulated hero Pip through a six-zone floating-island course, collect 30 Glow Rings and three Star Shards, stomp Shellbacks and Bramble Beetles, cross moving canyon platforms, activate a checkpoint, climb the summit tower, and open the exit portal.

## Highlights

- Original humanoid hero with a cap, face, overalls, gloved hands, independent arms and legs, boots, and procedural idle/run/jump/fall/land animation.
- Six connected zones with cottages, trees, hazards, reward blocks, moving platforms, a midpoint checkpoint, tower climb, and summit portal.
- Score system for rings, shards, reward blocks, enemy stomps, and a time-based completion bonus.
- Quest 3 controls with left-stick locomotion, A-button jump, 30° right-stick snap-turn, dead zones, and hold-both-grips recenter.
- No external franchise models or ripped assets; see [asset licenses](docs/ASSET-LICENSES.md).

## Run locally

```bash
npm install
npm run dev
```

Open the printed local URL for desktop play. `npm run build && npm run preview` serves a production build.

## Controls

See [docs/CONTROLS.md](docs/CONTROLS.md). Desktop: WASD/arrows, Space, Q/E, Escape, R. On a compatible secure WebXR browser, use **Enter VR**.

## Quality gates

```bash
npm test
npm run typecheck
npm run build
npm run lint
npm run format:check
npm run test:e2e
```

## Quest 3 — free browser path

This is a static WebXR app: no APK, developer account, store submission, or paid tool is required. Host the built `dist/` directory at any HTTPS static host (GitHub Pages is free), open that URL in Meta Quest Browser, then select **Enter VR**. Automated desktop checks cover WebXR setup and controller mapping; physical comfort and controller acceptance must still be completed on the headset using [the checklist](docs/QUEST-TEST-CHECKLIST.md).

## Architecture and limitations

Three.js renders the shared desktop/XR scene. Pure deterministic modules cover state, scoring, collection rules, input normalization, and Quest gamepad interpretation. A lightweight primitive collider drives the platform gameplay while Rapier initializes opportunistically. The Quest-friendly scene uses generated low-poly geometry, capped pixel ratio, limited shadows, fog, and no large textures or model downloads.
