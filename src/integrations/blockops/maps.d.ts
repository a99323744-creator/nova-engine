import type { Scene } from 'three';
export const MAP_INFO: Record<'base' | 'desert', { id: string; name: string; desc: string; seed: number }>;
export function createMap(id: 'base' | 'desert', scene: Scene): unknown;
