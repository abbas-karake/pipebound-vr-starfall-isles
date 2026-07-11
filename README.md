# Pipebound VR: Starfall Isles

An original, browser-based, toy-scale 3D platform adventure. Guide Pip through a floating island, collect Glow Seeds and three Star Shards, defeat Mosslings, trigger a reward block, cross a moving platform, and awaken the exit portal.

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

This is a static WebXR app: no APK, developer account, store submission, or paid tool is required. Host the built `dist/` directory at any HTTPS static host (GitHub Pages is free), open that URL in Meta Quest Browser, then select **Enter VR**. Physical acceptance remains pending; use [the checklist](docs/QUEST-TEST-CHECKLIST.md).

## Architecture and limitations

Three.js renders the shared desktop/XR scene. The game keeps pure deterministic state, semantic input, and game-rule modules separately testable. A lightweight deterministic primitive-collider fallback currently drives the vertical slice while Rapier initializes opportunistically; dedicated Rapier collision/controller integration, polished VR controller ray UI, settings persistence, audio, CI, and deployment automation remain backlog work. All visual assets are original/generated; see [asset licenses](docs/ASSET-LICENSES.md).
