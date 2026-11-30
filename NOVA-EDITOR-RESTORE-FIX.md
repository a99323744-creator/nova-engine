# NOVA Editor Home Screen Restore

This update makes the original NOVA Engine editor the application home screen again.

## What changed
- Removed the extra Development Studio landing wrapper from the default app route.
- The app now opens directly into the original editor: Hierarchy, Scene/Game viewport, Inspector, Toolbar, and the bottom Project/Console/Animation/Animator/Timeline/Profiler panel all use the same Zustand editor store.
- Set the editor to fill the full browser viewport and added global root sizing so the bottom panel does not collapse due to an unset `#root` height.
- Increased the default bottom panel height to 270px.
- Hierarchy rows now show Root/Child status and a tooltip with the exact parent name; indentation and expand/collapse continue to show the tree.

## Install
Replace the repository files with the contents of this ZIP (keep the repository's existing GitHub/Cloudflare settings and secrets). Commit and push, then wait for the Worker deployment.

## Important behavior
The original editor's own scene objects are editable through Hierarchy and Inspector. The BLOCK OPS source ZIP imported in the separate Code Workspace is not automatically converted into NOVA scene nodes: BLOCK OPS creates its Three.js world procedurally in JavaScript, and importing source files is not the same as importing a serialized scene. A dedicated Three.js scene adapter is still required for that conversion.
