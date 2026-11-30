# NOVA Combined Editor + ZIP Import Update

This update keeps the original NOVA editor as the home screen and adds the ZIP/folder project workspace as an overlay opened from the main toolbar.

## What is included

- Original NOVA editor remains the default screen: Hierarchy, Viewport, Inspector, Toolbar and bottom Project/Console/Animation/Animator/Timeline/Profiler panels.
- `Import ZIP` button in the original toolbar opens Project Workspace.
- Project Workspace imports standard ZIP archives (STORE and DEFLATE), browses nested folders, edits text files, keeps binary assets intact, imports a folder where the browser supports `webkitdirectory`, and exports the edited project ZIP.
- The workspace stays mounted while hidden, so imported files remain available while moving between the workspace and main editor during the same browser session.
- BLOCK OPS Scene tab is available after the ZIP contains `src/game/maps.js`, `src/game/builders.js`, and `src/game/world.js`.
- `Import map to main Scene` converts the supported map's visual boxes, spawn markers and pickups into NOVA GameObjects. They appear under a named root in the original Hierarchy and can be selected and edited with NOVA's existing Inspector and transform tools.

## Install

1. Extract this archive.
2. Copy all files and folders into the root of the existing `nova-engine` repository, preserving paths.
3. Commit and push the changes.
4. Wait for the configured Cloudflare build/deploy to finish.
5. Hard refresh the site with Ctrl+F5.
6. Click `Import ZIP` in the original NOVA toolbar, import the BLOCK OPS ZIP, open `3D Scene`, choose a map and click `Import map to main Scene`.

## Important limitations

- ZIP contents are retained in the Project Workspace's memory for the current page session. Export the ZIP before refreshing or closing the browser to keep source-file edits. The original NOVA scene is saved separately using NOVA's existing project save system.
- The BLOCK OPS converter uses the compatible map builder bundled with NOVA. It does not execute arbitrary JavaScript from an imported ZIP (for security), and it currently converts the supported block-map geometry, spawn points and pickups, not the live player, bot AI, weapon runtime, particles or all runtime effects.
- The imported map is converted to many editable cube GameObjects. Large maps may increase editor rendering and storage load.
- Local Vite/React project execution inside the browser is not implemented by this update; Live Game remains a hosted URL preview.
- Build verification could not be completed in this environment because the npm dependency installation did not finish and Vite was unavailable. Run `npm ci` and `npm run build` in the project repository before deploying.
