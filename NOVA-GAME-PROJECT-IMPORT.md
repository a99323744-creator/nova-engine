# NOVA Game Project Import (Main Editor)

This update imports a complete ZIP into the original NOVA editor instead of opening a separate workspace window.

## What changed

- The main toolbar's **Import ZIP** button reads a project archive directly.
- Imported source files are stored with their original relative paths in the NOVA project data.
- The bottom **Project** panel automatically switches to **Game Files** after import.
- Files are categorized into Scripts, Maps & World, Object Builders, 3D Models, Textures & Images, Audio, Styles, Configuration, Documentation, and Other Files.
- Selecting a text file opens it in the main center editor; changes are stored in the NOVA project and included in ZIP export.
- Binary files are preserved as base64 and included unchanged when exported.
- **Export ZIP** rebuilds an archive with the original file paths.
- Existing NOVA Assets, Hierarchy, Scene, Inspector, Console, Animation, Animator, Timeline, and Profiler remain available.

## Important detail about BLOCK OPS

The supplied BLOCK OPS archive has source files and SVG weapon artwork, but no standalone FBX/GLB/OBJ model files. Its map geometry is generated procedurally by JavaScript. In this archive:

- `src/game/maps.js` contains the map definitions.
- `src/game/builders.js` contains procedural geometry/object-building helpers.
- `src/game/world.js` contains voxel geometry, collision, raycasting, and world utilities.
- Other `src/game/*.js` files contain gameplay systems.
- `public/assets/weapons/*.svg` contains weapon artwork/icons.

Therefore the importer classifies and exposes the full source project; it does not claim that JS-generated geometry is already converted into independent editable NOVA scene objects. That requires a separate runtime scene adapter.

## Current limits

- ZIP64 archives are not supported.
- To keep browser local storage reliable, the expanded archive is limited to 4 MB.
- Text files can be edited in the center editor. Binary files are preserved and exported, but need a format-specific editor/importer to modify.
- After editing, use **Export ZIP** to create the updated game source archive.
