import { useStore } from './store';
import type { AssetType } from './types';
import { MATERIAL_DEFAULTS } from './components';

const readDataUrl = (f: File) =>
  new Promise<string>((ok, bad) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => bad(r.error);
    r.readAsDataURL(f);
  });

const TEX = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'];
const MODEL = ['glb', 'gltf', 'obj'];
const AUDIO = ['wav', 'mp3', 'ogg'];

/** Import files into the project with validation and metadata generation. */
export async function importFiles(files: FileList | File[]) {
  const st = useStore.getState();
  for (const f of Array.from(files)) {
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    const name = f.name.replace(/\.[^.]+$/, '');
    try {
      if (ext === 'js') {
        const content = await f.text();
        if (!/class\s+\w+\s+extends\s+NovaBehaviour/.test(content)) {
          st.log('warn', `Imported "${f.name}", but it contains no class deriving from NovaBehaviour.`);
        }
        st.addAsset({ name, type: 'script', content, ext, size: f.size });
      } else if (ext === 'cs') {
        st.log('error', `"${f.name}": C# scripts need the native NOVA runtime. This web build runs JavaScript NovaBehaviour scripts only.`);
        continue;
      } else if (['tga', 'hdr', 'exr', 'fbx'].includes(ext)) {
        st.log('error', `"${f.name}": .${ext} import is not implemented in this build (supported: ${[...TEX, ...MODEL, ...AUDIO].join(', ')}).`);
        continue;
      } else {
        let type: AssetType | null = null;
        if (TEX.includes(ext)) type = 'texture';
        else if (MODEL.includes(ext)) type = 'model';
        else if (AUDIO.includes(ext)) type = 'audio';
        if (!type) {
          st.log('error', `"${f.name}": unsupported file type .${ext}`);
          continue;
        }
        if (f.size > 12 * 1024 * 1024) st.log('warn', `"${f.name}" is ${(f.size / 1048576).toFixed(1)} MB — large assets may exceed browser storage; autosave may fail.`);
        const data = await readDataUrl(f);
        const id = st.addAsset({ name, type, data, ext, size: f.size });
        if (type === 'texture') {
          st.addAsset({ name: name + ' Mat', type: 'material', data: { ...MATERIAL_DEFAULTS, color: '#ffffff', mapId: id } });
        }
      }
      st.log('log', `Imported ${f.name} (${(f.size / 1024).toFixed(1)} KB).`);
    } catch (e: any) {
      st.log('error', `Failed to import "${f.name}": ${e?.message || e}`);
    }
  }
}
