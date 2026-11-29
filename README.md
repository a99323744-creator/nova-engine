# NOVA Engine (web edition)

A browser-hosted 3D game editor and runtime: React + TypeScript + Three.js (WebGL2).

> **Important:** this is *not* the native `NOVAEngine.exe` from the original specification. It was built in a
> web-only environment that cannot compile C#/C++ or produce Windows executables. Scripts are **JavaScript**
> (`class X extends NovaBehaviour`), physics is a custom engine (not Jolt), rendering is WebGL (not DX12/Vulkan).
> See *Help → Status* inside the editor for the exact list of implemented / not implemented features.

## Run
```
npm install
npm run dev        # editor with hot reload
npm run build      # single-file editor at dist/index.html
```

## Test
```
npx esbuild tests/core.test.ts --bundle --platform=node --format=cjs --outfile=/tmp/core.test.cjs && node /tmp/core.test.cjs
```
Covers physics (rest, grounded, events, raycast), script compilation + execution (WASDMovement), store operations
(create / reparent / duplicate / delete / undo / redo / prefab) and all project templates.

## Layout
```
src/engine/types.ts       data model (nodes, components, assets, project)
src/engine/components.ts  component schema → drives the Inspector
src/engine/store.ts       zustand store: scene graph, undo/redo, assets, prefabs
src/engine/engine.ts      Three.js renderer, gizmos, play mode, particles, audio
src/engine/physics.ts     rigid bodies, colliders, triggers, ray casts
src/engine/scripting.ts   NovaBehaviour API, Input, Time, compiler + field reflection
src/engine/templates.ts   project templates and sample scripts
src/engine/importer.ts    asset import pipeline
src/engine/build.ts       standalone player export
src/components/*          editor panels, dialogs, script editor
tests/core.test.ts        headless tests
```

## Build / export
*Build* downloads a single `.html` that embeds the player runtime and your project. It runs offline in any modern
browser without the editor (wrap it with Electron/WebView2 if you need an `.exe`).
The editor must be served over http(s) for Build to work (it re-fetches its own bundle).

## Third-party licenses
three.js (MIT), React (MIT), zustand (MIT), lucide-react (ISC), Tailwind CSS (MIT).
