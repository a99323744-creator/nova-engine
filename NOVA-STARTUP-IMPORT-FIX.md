# NOVA startup and ZIP import fix

## What changed
- NOVA now starts with a dedicated Game Project Launcher after the initial engine boot.
- The launcher provides an Import Game ZIP action and shows progress/errors while the archive is read.
- A successfully imported archive enters the main editor automatically.
- If a previously imported project is available in browser storage, the launcher offers Continue Existing Project.
- The main editor continues to provide Import ZIP and Export ZIP from its toolbar.
- Fixed the Project panel render crash: the panel referenced an undefined `ProjectPanel` component even though the implemented component is `GameFilesPanel`.
- The Project tab now shows the imported game's original folder/file tree; if no game files exist, it falls back to NOVA's asset panel.

## Install
Replace the repository contents with the contents of this archive, commit and push, then wait for Cloudflare to deploy. Hard-refresh the site with Ctrl+F5.

## Notes
- The ZIP reader currently limits total extracted project size to 4 MiB and individual files to 40 MiB.
- Imported files are saved in the current NOVA project data when browser storage has enough quota. Always use Export ZIP for a portable backup.
- Source syntax was checked with the installed TypeScript transpiler. A full Vite production build could not be run in this environment because the Vite package installation was incomplete.
