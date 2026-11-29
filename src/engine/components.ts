import type { AssetType } from './types';

export interface Field {
  key: string;
  label: string;
  kind: 'number' | 'range' | 'color' | 'bool' | 'select' | 'asset';
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  assetType?: AssetType;
  showIf?: (p: Record<string, any>) => boolean;
}

export interface CompDef {
  label: string;
  defaults: Record<string, any>;
  fields: Field[];
  unique?: boolean;
  hint?: string;
}

export const SHAPES = ['cube', 'sphere', 'capsule', 'cylinder', 'plane', 'cone', 'torus', 'model'];

export const MATERIAL_FIELDS: Field[] = [
  { key: 'color', label: 'Base Color', kind: 'color' },
  { key: 'metallic', label: 'Metallic', kind: 'range', min: 0, max: 1, step: 0.01 },
  { key: 'roughness', label: 'Roughness', kind: 'range', min: 0, max: 1, step: 0.01 },
  { key: 'emissive', label: 'Emission', kind: 'color' },
  { key: 'emissiveIntensity', label: 'Emission Power', kind: 'range', min: 0, max: 10, step: 0.1 },
  { key: 'opacity', label: 'Opacity', kind: 'range', min: 0, max: 1, step: 0.01 },
  { key: 'mapId', label: 'Albedo Texture', kind: 'asset', assetType: 'texture' },
];

export const MATERIAL_DEFAULTS = {
  color: '#cfd6e0',
  metallic: 0,
  roughness: 0.6,
  emissive: '#000000',
  emissiveIntensity: 1,
  opacity: 1,
  mapId: '',
};

export const COMP_DEFS: Record<string, CompDef> = {
  MeshRenderer: {
    label: 'Mesh Renderer',
    unique: true,
    defaults: {
      shape: 'cube',
      modelId: '',
      materialId: '',
      ...MATERIAL_DEFAULTS,
      wireframe: false,
      castShadow: true,
      receiveShadow: true,
    },
    fields: [
      { key: 'shape', label: 'Mesh', kind: 'select', options: SHAPES },
      { key: 'modelId', label: 'Model', kind: 'asset', assetType: 'model', showIf: (p) => p.shape === 'model' },
      { key: 'wireframe', label: 'Wireframe', kind: 'bool' },
      { key: 'castShadow', label: 'Cast Shadows', kind: 'bool' },
      { key: 'receiveShadow', label: 'Receive Shadows', kind: 'bool' },
    ],
  },
  Light: {
    label: 'Light',
    unique: true,
    defaults: { kind: 'point', color: '#ffffff', intensity: 20, range: 25, angle: 35, castShadow: true },
    fields: [
      { key: 'kind', label: 'Type', kind: 'select', options: ['directional', 'point', 'spot'] },
      { key: 'color', label: 'Color', kind: 'color' },
      { key: 'intensity', label: 'Intensity', kind: 'range', min: 0, max: 100, step: 0.1 },
      { key: 'range', label: 'Range', kind: 'number', min: 0, step: 0.5, showIf: (p) => p.kind !== 'directional' },
      { key: 'angle', label: 'Spot Angle', kind: 'range', min: 5, max: 90, step: 1, showIf: (p) => p.kind === 'spot' },
      { key: 'castShadow', label: 'Cast Shadows', kind: 'bool' },
    ],
  },
  Camera: {
    label: 'Camera',
    unique: true,
    defaults: { fov: 60, near: 0.1, far: 500, orthographic: false, orthoSize: 6 },
    fields: [
      { key: 'orthographic', label: 'Orthographic', kind: 'bool' },
      { key: 'fov', label: 'Field of View', kind: 'range', min: 10, max: 120, step: 1, showIf: (p) => !p.orthographic },
      { key: 'orthoSize', label: 'Size', kind: 'number', min: 0.1, step: 0.5, showIf: (p) => p.orthographic },
      { key: 'near', label: 'Near Clip', kind: 'number', min: 0.01, step: 0.05 },
      { key: 'far', label: 'Far Clip', kind: 'number', min: 1, step: 10 },
    ],
  },
  Rigidbody: {
    label: 'Rigidbody',
    unique: true,
    hint: 'Requires a Collider on the same object to collide.',
    defaults: { mass: 1, drag: 0.05, useGravity: true, isKinematic: false },
    fields: [
      { key: 'mass', label: 'Mass', kind: 'number', min: 0.01, step: 0.1 },
      { key: 'drag', label: 'Drag', kind: 'number', min: 0, step: 0.01 },
      { key: 'useGravity', label: 'Use Gravity', kind: 'bool' },
      { key: 'isKinematic', label: 'Is Kinematic', kind: 'bool' },
    ],
  },
  Collider: {
    label: 'Collider',
    unique: true,
    hint: 'Colliders are axis-aligned (rotation is ignored by the built-in physics).',
    defaults: { shape: 'box', sizeX: 1, sizeY: 1, sizeZ: 1, radius: 0.5, isTrigger: false, bounciness: 0.2, friction: 0.5 },
    fields: [
      { key: 'shape', label: 'Shape', kind: 'select', options: ['box', 'sphere'] },
      { key: 'sizeX', label: 'Size X', kind: 'number', min: 0.01, step: 0.1, showIf: (p) => p.shape === 'box' },
      { key: 'sizeY', label: 'Size Y', kind: 'number', min: 0.01, step: 0.1, showIf: (p) => p.shape === 'box' },
      { key: 'sizeZ', label: 'Size Z', kind: 'number', min: 0.01, step: 0.1, showIf: (p) => p.shape === 'box' },
      { key: 'radius', label: 'Radius', kind: 'number', min: 0.01, step: 0.05, showIf: (p) => p.shape === 'sphere' },
      { key: 'isTrigger', label: 'Is Trigger', kind: 'bool' },
      { key: 'bounciness', label: 'Bounciness', kind: 'range', min: 0, max: 1, step: 0.01 },
      { key: 'friction', label: 'Friction', kind: 'range', min: 0, max: 1, step: 0.01 },
    ],
  },
  AudioSource: {
    label: 'Audio Source',
    unique: true,
    hint: 'Import a WAV / MP3 / OGG file in the Project panel, then assign it here.',
    defaults: { clipId: '', volume: 1, pitch: 1, loop: true, playOnAwake: true, spatial: true },
    fields: [
      { key: 'clipId', label: 'Audio Clip', kind: 'asset', assetType: 'audio' },
      { key: 'volume', label: 'Volume', kind: 'range', min: 0, max: 1, step: 0.01 },
      { key: 'pitch', label: 'Pitch', kind: 'range', min: 0.25, max: 3, step: 0.01 },
      { key: 'loop', label: 'Loop', kind: 'bool' },
      { key: 'playOnAwake', label: 'Play On Awake', kind: 'bool' },
      { key: 'spatial', label: '3D Spatial', kind: 'bool' },
    ],
  },
  ParticleSystem: {
    label: 'Particle System',
    unique: true,
    hint: 'Emits along the object\'s local +Y axis. Previews live in the Scene view.',
    defaults: {
      rate: 40,
      lifetime: 2,
      speed: 3,
      spread: 25,
      gravity: -2,
      size: 0.18,
      startColor: '#ffb347',
      endColor: '#ff2a00',
      maxParticles: 600,
    },
    fields: [
      { key: 'rate', label: 'Emission / sec', kind: 'number', min: 0, step: 1 },
      { key: 'lifetime', label: 'Lifetime', kind: 'number', min: 0.1, step: 0.1 },
      { key: 'speed', label: 'Start Speed', kind: 'number', step: 0.1 },
      { key: 'spread', label: 'Cone Angle', kind: 'range', min: 0, max: 180, step: 1 },
      { key: 'gravity', label: 'Gravity', kind: 'number', step: 0.1 },
      { key: 'size', label: 'Size', kind: 'number', min: 0.01, step: 0.01 },
      { key: 'startColor', label: 'Start Color', kind: 'color' },
      { key: 'endColor', label: 'End Color', kind: 'color' },
      { key: 'maxParticles', label: 'Max Particles', kind: 'number', min: 1, step: 50 },
    ],
  },
  Animator: {
    label: 'Animator (procedural)',
    unique: true,
    hint: 'Procedural motion presets applied in Play mode (no skeletal clips yet).',
    defaults: { preset: 'spin', speed: 1, amplitude: 1 },
    fields: [
      { key: 'preset', label: 'Preset', kind: 'select', options: ['spin', 'bob', 'pulse', 'orbit'] },
      { key: 'speed', label: 'Speed', kind: 'number', step: 0.1 },
      { key: 'amplitude', label: 'Amplitude', kind: 'number', step: 0.1 },
    ],
  },
  Script: {
    label: 'Script',
    defaults: { scriptId: '', vars: {} },
    fields: [],
  },
};
