import type { ProjectData } from './types';

export interface ProjectMeta {
  id: string;
  name: string;
  updated: number;
  template?: string;
}

const INDEX = 'nova.index';
const KEY = (id: string) => 'nova.proj.' + id;
const LAST = 'nova.last';

export function listProjects(): ProjectMeta[] {
  try {
    return JSON.parse(localStorage.getItem(INDEX) || '[]');
  } catch {
    return [];
  }
}
function writeIndex(l: ProjectMeta[]) {
  try {
    localStorage.setItem(INDEX, JSON.stringify(l));
  } catch {
    /* ignore */
  }
}

export function saveProjectData(id: string, data: ProjectData): boolean {
  try {
    localStorage.setItem(KEY(id), JSON.stringify(data));
    const l = listProjects().filter((p) => p.id !== id);
    l.unshift({ id, name: data.name, updated: Date.now() });
    writeIndex(l);
    localStorage.setItem(LAST, id);
    return true;
  } catch {
    return false;
  }
}

export function loadProjectData(id: string): ProjectData | null {
  try {
    const raw = localStorage.getItem(KEY(id));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const lastProjectId = () => localStorage.getItem(LAST);
export const setLastProject = (id: string) => localStorage.setItem(LAST, id);

export function deleteProject(id: string) {
  localStorage.removeItem(KEY(id));
  writeIndex(listProjects().filter((p) => p.id !== id));
  if (localStorage.getItem(LAST) === id) localStorage.removeItem(LAST);
}

export function renameProject(id: string, name: string) {
  const d = loadProjectData(id);
  if (!d) return;
  d.name = name;
  saveProjectData(id, d);
}

export function duplicateProject(id: string, newId: string): boolean {
  const d = loadProjectData(id);
  if (!d) return false;
  d.name = d.name + ' Copy';
  return saveProjectData(newId, d);
}
