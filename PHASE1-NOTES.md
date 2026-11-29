# NOVA Phase 1 workspace update

This update keeps the existing NOVA Engine editor and adds a top-level workspace with three areas:

- Game Studio: the original 3D editor remains intact.
- Code Workspace: import one or more local text/source files, edit them in-browser, and download the edited file.
- Server Manager: a clearly marked non-connected preview of the planned Render administration area.

## Important limitations in this phase

- Code Workspace edits imported copies in the browser. It does not write directly to the user's disk, GitHub, or Render.
- Server Manager is UI only. No server actions are wired up yet.
- The next phase should add a protected backend, GitHub repository access, and Render integration. Secrets must remain on the backend as environment variables, never in browser code.

## Run

```bash
npm ci
npm run dev
```

## Build

```bash
npm run build
```
