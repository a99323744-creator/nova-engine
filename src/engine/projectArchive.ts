import type { ImportedFileCategory, ImportedProjectFile } from './types';

export interface ZipEntryBytes { path: string; bytes: Uint8Array }

const decoder = new TextDecoder('utf-8', { fatal: false });
const encoder = new TextEncoder();
const extOf = (path: string) => path.split('.').pop()?.toLowerCase() || '';
const basename = (path: string) => path.split('/').pop() || path;

function u16(v: DataView, o: number) { return v.getUint16(o, true); }
function u32(v: DataView, o: number) { return v.getUint32(o, true); }

export function classifyImportedFile(path: string): ImportedFileCategory {
  const p = path.toLowerCase();
  const name = basename(p);
  const ext = extOf(p);
  if (/(^|\/)(maps?|levels?|arenas?)(\/|\.|$)/.test(p) || /(^|\/)(maps?|levels?)\.(js|ts|json)$/.test(p)) return 'maps';
  if (/(^|\/)(builders?|objects?|prefabs?)(\/|\.|$)/.test(p) || /(^|\/)builders?\.(js|ts)$/.test(p)) return 'objects';
  if (['glb','gltf','obj','fbx','blend','stl','dae'].includes(ext)) return 'models';
  if (['png','jpg','jpeg','webp','gif','bmp','svg','ico','tga','hdr','exr'].includes(ext)) return 'textures';
  if (['wav','mp3','ogg','m4a','flac'].includes(ext)) return 'audio';
  if (['css','scss','sass','less'].includes(ext)) return 'styles';
  if (['md','txt','rst','pdf'].includes(ext)) return 'docs';
  if (['json','jsonc','yaml','yml','toml','ini','lock','xml','env','bat','sh','html','htm'].includes(ext) || ['package.json','vite.config.ts','tsconfig.json'].includes(name)) return 'config';
  if (['js','jsx','ts','tsx','mjs','cjs'].includes(ext)) return 'scripts';
  return 'other';
}

function mimeFor(ext: string) {
  const map: Record<string, string> = {
    js:'text/javascript', jsx:'text/jsx', ts:'text/typescript', tsx:'text/tsx', mjs:'text/javascript', cjs:'text/javascript',
    css:'text/css', scss:'text/x-scss', html:'text/html', htm:'text/html', json:'application/json', md:'text/markdown', txt:'text/plain',
    svg:'image/svg+xml', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', gif:'image/gif', ico:'image/x-icon',
    wav:'audio/wav', mp3:'audio/mpeg', ogg:'audio/ogg', glb:'model/gltf-binary', gltf:'model/gltf+json', obj:'text/plain',
  };
  return map[ext] || 'application/octet-stream';
}

function isTextFile(path: string, bytes: Uint8Array) {
  const ext = extOf(path);
  const known = ['js','jsx','ts','tsx','mjs','cjs','css','scss','html','htm','json','jsonc','md','txt','yml','yaml','toml','ini','xml','svg','sh','bat','env','gitignore','gitkeep','lock'];
  if (known.includes(ext) || ['Dockerfile','.gitignore','.npmrc'].includes(basename(path))) return true;
  const sample = bytes.subarray(0, Math.min(bytes.length, 1024));
  return !sample.some((b) => b === 0);
}

export async function readProjectZip(file: File): Promise<ImportedProjectFile[]> {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (u32(view, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('فایل ZIP معتبر نیست یا از ZIP64 استفاده می‌کند.');
  const count = u16(view, eocd + 10);
  const cdOffset = u32(view, eocd + 16);
  let cursor = cdOffset;
  const raw: ZipEntryBytes[] = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (u32(view, cursor) !== 0x02014b50) throw new Error('فهرست فایل‌های ZIP خراب است.');
    const method = u16(view, cursor + 10);
    const csize = u32(view, cursor + 20);
    const usize = u32(view, cursor + 24);
    const nameLen = u16(view, cursor + 28);
    const extraLen = u16(view, cursor + 30);
    const commentLen = u16(view, cursor + 32);
    const localOffset = u32(view, cursor + 42);
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLen)).replace(/\\/g, '/');
    cursor += 46 + nameLen + extraLen + commentLen;
    if (!name || name.endsWith('/') || name.startsWith('/') || name.split('/').some((part) => part === '..' || part === '.')) continue;
    if (name.startsWith('__MACOSX/') || name.endsWith('.DS_Store')) continue;
    if (usize > 40 * 1024 * 1024) throw new Error(`فایل ${name} بیشتر از ۴۰ مگابایت است و برای جلوگیری از پر شدن حافظه وارد نشد.`);
    total += usize;
    if (total > 4 * 1024 * 1024) throw new Error('حجم استخراج‌شده این پروژه بیشتر از ۴ مگابایت است. برای نسخه وب NOVA فعلاً پروژه‌های کوچک‌تر را وارد کن.');
    if (u32(view, localOffset) !== 0x04034b50) throw new Error(`هدر فایل ${name} خراب است.`);
    const localNameLen = u16(view, localOffset + 26);
    const localExtraLen = u16(view, localOffset + 28);
    const start = localOffset + 30 + localNameLen + localExtraLen;
    const compressed = bytes.slice(start, start + csize);
    let data: Uint8Array;
    if (method === 0) data = compressed;
    else if (method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('مرورگر برای استخراج ZIP فشرده به Chrome یا Edge جدید نیاز دارد.');
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error(`روش فشرده‌سازی ${method} برای ${name} پشتیبانی نمی‌شود.`);
    if (data.length !== usize) throw new Error(`اندازه فایل ${name} صحیح نیست.`);
    raw.push({ path: name, bytes: data });
  }
  if (!raw.length) throw new Error('هیچ فایلی در ZIP پیدا نشد.');

  // Remove the common enclosing folder created by GitHub's Download ZIP.
  const firstParts = raw[0].path.split('/');
  if (firstParts.length > 1 && raw.every((entry) => entry.path.startsWith(firstParts[0] + '/'))) {
    const root = firstParts[0] + '/';
    raw.forEach((entry) => { entry.path = entry.path.slice(root.length); });
  }

  return raw.map(({ path, bytes }) => {
    const ext = extOf(path);
    const text = isTextFile(path, bytes);
    return {
      path,
      name: basename(path),
      ext,
      category: classifyImportedFile(path),
      encoding: text ? 'utf8' : 'base64',
      content: text ? decoder.decode(bytes) : toBase64(bytes),
      size: bytes.length,
      mime: mimeFor(ext),
    };
  });
}

function toBase64(bytes: Uint8Array) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}

export function importedFileBytes(file: ImportedProjectFile): Uint8Array {
  if (file.encoding === 'utf8') return encoder.encode(file.content);
  const binary = atob(file.content);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); table[n] = c >>> 0; }
  return table;
})();
function crc32(data: Uint8Array) { let c = 0xffffffff; for (const b of data) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export function buildProjectZip(files: ImportedProjectFile[]) {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.path);
    const data = importedFileBytes(file);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true); local.set(name, 30);
    localParts.push(local, data);
    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true); central.set(name, 46);
    centralParts.push(central); offset += local.length + data.length;
  }
  const centralSize = centralParts.reduce((sum, item) => sum + item.length, 0);
  const end = new Uint8Array(22); const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  return new Blob([...localParts, ...centralParts, end], { type: 'application/zip' });
}
