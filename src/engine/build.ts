import { useStore } from './store';
import type { ProjectData } from './types';

export function download(name: string, content: string | Blob, mime = 'text/plain') {
  const blob = typeof content === 'string' ? new Blob([content], { type: mime }) : content;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const safe = (s: string) => s.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'Game';

/**
 * Standalone web build: the editor bundle is a single self-contained HTML file. A build embeds the
 * serialized project in it; at start-up the bundle detects `window.__NOVA_PLAYER__` and boots the
 * player (no editor UI) directly into Play mode.
 */
export async function buildPlayer() {
  const st = useStore.getState();
  const data: ProjectData = st.serialize();
  const b = data.build;
  st.log('log', `Building "${b.productName}" v${b.version} (${b.development ? 'Development' : 'Release'})…`);
  let html: string;
  try {
    const res = await fetch(location.href.split('#')[0].split('?')[0], { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } catch (e: any) {
    st.log('error', `Build failed: cannot read the player runtime (${e?.message || e}). Open the editor via http(s) instead of file://.`);
    return false;
  }
  if (html.includes('__NOVA_PLAYER__=')) {
    st.log('error', 'Build failed: runtime already contains a project.');
    return false;
  }
  const payload = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const inject = `<script>window.__NOVA_PLAYER__=${payload};</script>`;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${b.productName.replace(/[<>&]/g, '')}</title>`);
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + inject) : inject + html;
  const file = `${safe(b.productName)}_v${b.version}${b.development ? '_dev' : ''}.html`;
  download(file, html, 'text/html');
  st.log('log', `✔ Build complete: ${file} (${(html.length / 1048576).toFixed(2)} MB). Open it in any modern browser — no editor required.`);
  return true;
}

export function exportProject() {
  const st = useStore.getState();
  download(`${safe(st.projectName)}.novaproject.json`, JSON.stringify(st.serialize(), null, 2), 'application/json');
  st.log('log', `Exported project "${st.projectName}".`);
}
