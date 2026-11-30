# NOVA Engine – Project Workspace Upgrade

## Included
- Import standard ZIP projects (ZIP STORE and DEFLATE) without a third-party library.
- Import a folder through the browser folder picker where supported.
- Browse nested project folders and files.
- Edit text/code files and retain binary assets unchanged.
- Download a selected file or export the complete project as a ZIP.
- Asset Browser for images, models, audio and video.
- Project Diagnostics for common project entry files.
- BLOCK OPS map overview panel for the two known map IDs.
- Live Game iframe preview with editable URL and reload action.

## Important limitations
- Map Preview is a generated top-down guide, not an exact rendering of the original Three.js map geometry.
- Live Game preview opens the hosted game URL (default: GitHub Pages). It does not compile or execute the imported local Vite project.
- Project edits remain in browser memory until Export project ZIP is used. This workspace does not commit to GitHub.
- ZIP64 and uncommon ZIP compression methods are not supported. Standard ZIP STORE/DEFLATE archives are supported.
- Large ZIP archives can use significant browser memory. Individual extracted files above 80 MB are rejected.
- Server Manager remains a UI placeholder; no live Render commands are exposed by this update.

## Deploy
Replace `src/components/Workspace.tsx` in the NOVA Engine repository with the file from this update, commit and push. Cloudflare's connected build should deploy the change. This environment did not have installable npm dependencies, so a production build could not be run here; verify the Cloudflare build result before using it.
