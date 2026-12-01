# NOVA – BLOCK OPS project workflow

## What happens after Import ZIP

- NOVA detects the BLOCK OPS project by its `index.html`, `src/game/game.js`, and `src/game/maps.js` files.
- The Project panel shows the imported archive's original folder and file names as a tree. Selecting a source file opens it in the central editor.
- The editor creates an editable scene from the BLOCK OPS map builders. The map root contains `Environment`, `Collision Geometry`, `Decorations`, `Spawn Points`, and `Pickups` groups.
- Each generated block is a regular NOVA GameObject with a Mesh Renderer. Selecting it in the Scene view or Hierarchy selects the same object in the Inspector. NOVA's existing Transform gizmos and Inspector fields edit position, rotation, scale, and material properties.
- The scene tabs are `NOVA Scene`, `Main Menu`, `Mission Select`, `Military Base`, and `Desert Town`.
- The Main Menu and Mission Select tabs render a static preview from the imported `index.html` and game stylesheet.
- Toolbar Play opens the live game build in an iframe. It starts at the game's original main menu. The user can then press Play in the game menu, select a mode/map, and deploy. Stop returns to the editor's Main Menu preview.

## Live runtime note

A browser-only NOVA editor cannot run an arbitrary Vite/React ZIP as a local Vite development server. The live runtime therefore uses the published game URL configured in the Game view. The default is the known BLOCK OPS GitHub Pages URL. Change the URL in the Live Game bar and press Enter/Refresh to use another deployment. This URL is saved in browser localStorage.

Changes made to imported source files or editor map objects do not automatically change the published runtime. Export the ZIP and deploy/build the changed game to a host, then set the Live Game URL to that build. The current map importer converts the real map builder's box geometry, spawn points, and pickups into editable NOVA objects; it does not yet reconstruct every runtime-only actor, bot, weapon animation, particle effect, or DOM UI control as a native NOVA object.

## Files changed

- `src/engine/store.ts`: imported game kind, active scene and live preview URL state.
- `src/integrations/blockops/importScenes.ts`: converts BLOCK OPS map builder output to editable NOVA GameObjects.
- `src/components/Viewport.tsx`: scene tabs, imported UI previews, editable map scenes and live runtime iframe.
- `src/components/Toolbar.tsx`: Play/Stop routing for the imported game.
- `src/components/Hierarchy.tsx`: creates new objects under the active BLOCK OPS scene root.
- `src/components/BottomPanel.tsx`: original-path Project tree for imported files.

## Validation

The modified TS/TSX files were syntax-transpiled with the installed TypeScript compiler. A complete Vite build could not be run in this environment because `npm ci` did not finish installing the project's dependencies. Run `npm ci` and `npm run build` in the project folder before deploying.
