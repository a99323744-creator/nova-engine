export type Vec3 = [number, number, number];

export interface Comp {
  id: string;
  type: string;
  enabled: boolean;
  props: Record<string, any>;
}

export interface GNode {
  id: string;
  name: string;
  parent: string | null;
  children: string[];
  active: boolean;
  position: Vec3;
  rotation: Vec3; // degrees
  scale: Vec3;
  comps: Comp[];
}

export type AssetType = 'script' | 'material' | 'prefab' | 'texture' | 'model' | 'audio';

export type ImportedFileCategory = 'scripts' | 'maps' | 'objects' | 'models' | 'textures' | 'audio' | 'styles' | 'config' | 'docs' | 'other';
export interface ImportedProjectFile {
  path: string;
  name: string;
  ext: string;
  category: ImportedFileCategory;
  encoding: 'utf8' | 'base64';
  content: string;
  size: number;
  mime: string;
}

export interface Asset {
  id: string;
  name: string;
  type: AssetType;
  content?: string; // script source
  data?: any; // material props / prefab subtree / dataURL
  ext?: string;
  size?: number;
  favorite?: boolean;
}

export interface Env {
  background: string;
  fog: boolean;
  fogColor: string;
  fogDensity: number;
  ambient: number;
  exposure: number;
  shadows: boolean;
}

export interface AxisBinding {
  pos: string;
  neg: string;
}

export interface Settings {
  gravity: number;
  mouseSensitivity: number;
  axes: Record<string, AxisBinding>;
}

export interface BuildSettings {
  productName: string;
  companyName: string;
  version: string;
  development: boolean;
  showFps: boolean;
}

export interface ProjectData {
  name: string;
  nodes: Record<string, GNode>;
  rootIds: string[];
  assets: Asset[];
  importedFiles?: ImportedProjectFile[];
  importedProjectName?: string;
  env: Env;
  settings: Settings;
  build: BuildSettings;
}

export interface LogEntry {
  id: number;
  level: 'log' | 'warn' | 'error';
  msg: string;
  stack?: string;
  time: number;
  count: number;
}

export const DEFAULT_ENV: Env = {
  background: '#2b3340',
  fog: false,
  fogColor: '#2b3340',
  fogDensity: 0.02,
  ambient: 0.6,
  exposure: 1,
  shadows: true,
};

export const DEFAULT_SETTINGS: Settings = {
  gravity: -9.81,
  mouseSensitivity: 1,
  axes: {
    Horizontal: { pos: 'D, ArrowRight', neg: 'A, ArrowLeft' },
    Vertical: { pos: 'W, ArrowUp', neg: 'S, ArrowDown' },
  },
};

export const DEFAULT_BUILD: BuildSettings = {
  productName: 'My Nova Game',
  companyName: 'DefaultCompany',
  version: '1.0.0',
  development: false,
  showFps: false,
};
