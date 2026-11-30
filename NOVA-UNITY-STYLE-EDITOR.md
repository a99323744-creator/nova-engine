# NOVA Unity-style Editor Layout Upgrade

This upgrade keeps NOVA's existing engine and reorganizes its editor UI into a Unity-inspired docked workspace.

## Layout
- Top menu row: File, Edit, Assets, GameObject, Component, Window, Help.
- Main toolbar: project actions, undo/redo, Play/Pause/Step/Stop, Build and settings.
- Left dock: Hierarchy.
- Center dock: Scene, Game and Script tabs with the existing viewport tools.
- Right dock: Inspector.
- Bottom dock: Project, Console, Animation, Animator, Timeline and Profiler.
- Bottom status bar: project name, object count, asset count and save state.
- Left/right/bottom splitters remain resizable and the layout is saved in localStorage.

## Animation tools included
- Animation panel can add an Animator component to the selected object.
- Edit existing procedural presets: Spin, Bob, Pulse and Orbit.
- Adjust Speed and Amplitude.
- Animator overview lists all objects with Animator components and selects them in the Hierarchy.
- Timeline panel provides frame navigation and shows selected objects / Animator tracks.

## Existing engine features retained
- Scene object creation, hierarchy parenting, multi-selection, rename, duplicate, delete.
- Transform tools (W/E/R), snapping, focus selection and Scene/Game view switching.
- Inspector component editing, material editing, scripts, assets, Project browser, Console and Profiler.

## Honest feature boundary
The Animation and Timeline panels are currently editor tooling around NOVA's existing procedural Animator component. They do not yet record or play transform keyframes, edit animation curves, import skeletal animation clips, or provide Mecanim-style state machines/blend trees. The editor also remains a browser-based Three.js engine, not a full native Unity replacement.

## Install
Replace the supplied project files in the `nova-engine-main` repository, commit, and allow the existing Cloudflare build/deploy workflow to publish the update. Do not upload `node_modules`.
