# NOVA Scene Importer – BLOCK OPS

This upgrade adds a **3D Scene** tab to Code Workspace for the BLOCK OPS project archive.

## What it does
- Detects a BLOCK OPS archive by `src/game/maps.js`, `src/game/builders.js`, and `src/game/world.js`.
- Uses the matching bundled map-generation modules copied from the supplied BLOCK OPS project to construct the actual procedural map geometry.
- Renders every generated world box/decorative box as an individually selectable Three.js mesh.
- Adds blue/red/any spawn markers and health/ammo pickup markers to the hierarchy.
- Provides orbit camera controls, zoom, click selection, object hierarchy search, and read-only transform/color/collision inspection.
- Supports both `Abandoned Military Base` and `Blocky Desert Town`.

## Important current limits
- This is a real 3D view of the procedural static map geometry, not the live running game.
- It does not yet include runtime player/bot instances, weapon viewmodels, HUD elements, or dynamic effects.
- Object transform editing and writing scene edits back into the game's procedural source are not included in this phase.
- The importer currently targets the BLOCK OPS map API and expects the three source paths above in the imported ZIP.

## Install
Replace `src/components/Workspace.tsx` and add the new `src/components/BlockOpsSceneView.tsx` plus `src/integrations/blockops/` folder. Keep the existing `three` dependency already present in NOVA's package.json.
