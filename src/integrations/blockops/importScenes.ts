import * as THREE from 'three';
import { createMap, MAP_INFO } from './maps.js';
import { mkComp, uid } from '../../engine/templates';
import type { GNode } from '../../engine/types';

export type BlockOpsMapId = 'base' | 'desert';

function makeNode(
  nodes: Record<string, GNode>,
  parent: GNode,
  name: string,
  position: [number, number, number],
  scale: [number, number, number],
  color: string,
  shape: 'cube' | 'sphere' = 'cube',
) {
  const id = uid();
  const node: GNode = {
    id,
    name,
    parent: parent.id,
    children: [],
    active: true,
    position,
    rotation: [0, 0, 0],
    scale,
    comps: [mkComp('MeshRenderer', { shape, color, roughness: 0.88, castShadow: true, receiveShadow: true })],
  };
  nodes[id] = node;
  parent.children.push(id);
  return node;
}

function makeGroup(nodes: Record<string, GNode>, parent: GNode, name: string) {
  const id = uid();
  const node: GNode = {
    id, name, parent: parent.id, children: [], active: true,
    position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], comps: [],
  };
  nodes[id] = node;
  parent.children.push(id);
  return node;
}

/** Converts the real BLOCK OPS map builder output into editable NOVA GameObjects. */
export function buildBlockOpsScene(mapId: BlockOpsMapId) {
  const tempScene = new THREE.Scene();
  const world = createMap(mapId, tempScene) as any;
  const nodes: Record<string, GNode> = {};
  const rootId = uid();
  const root: GNode = {
    id: rootId,
    name: `[BLOCK OPS] ${MAP_INFO[mapId].name}`,
    parent: null,
    children: [],
    active: true,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    comps: [],
  };
  nodes[rootId] = root;

  const ground = makeGroup(nodes, root, 'Environment');
  makeNode(nodes, ground, 'Ground', [0, -0.16, 0], [700, 0.32, 700], `#${Number(world.groundColor || 0x66774a).toString(16).padStart(6, '0')}`);

  const structures = makeGroup(nodes, root, 'Collision Geometry');
  const decorations = makeGroup(nodes, root, 'Decorations');
  const visual = (world.visualObjects || []) as Array<{x:number;y:number;z:number;sx:number;sy:number;sz:number;color:number;collide:boolean}>;
  visual.forEach((item, index) => {
    const group = item.collide ? structures : decorations;
    const label = item.collide ? 'Block' : 'Decoration';
    const color = `#${(item.color >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
    makeNode(
      nodes,
      group,
      `${label} ${String(index + 1).padStart(4, '0')}`,
      [item.x, item.y + item.sy / 2, item.z],
      [item.sx, item.sy, item.sz],
      color,
    );
  });

  const spawns = makeGroup(nodes, root, 'Spawn Points');
  for (const team of ['blue', 'red', 'any'] as const) {
    (world.spawns?.[team] || []).forEach((point: number[], index: number) => {
      const color = team === 'blue' ? '#2878ff' : team === 'red' ? '#f04444' : '#e8e8e8';
      makeNode(nodes, spawns, `${team.toUpperCase()} Spawn ${String(index + 1).padStart(2, '0')}`, [point[0], 0.16, point[1]], [1.8, 0.25, 1.8], color);
    });
  }

  const pickups = makeGroup(nodes, root, 'Pickups');
  (world.pickups || []).forEach((pickup: {type:string;x:number;z:number}, index: number) => {
    makeNode(nodes, pickups, `${pickup.type === 'health' ? 'Health' : 'Ammo'} Pickup ${String(index + 1).padStart(2, '0')}`,
      [pickup.x, 0.8, pickup.z], [0.85, 1.1, 0.85], pickup.type === 'health' ? '#38d66b' : '#f4c542', 'cube');
  });

  // Dispose temporary map render resources. NOVA renders the editable nodes itself.
  tempScene.traverse((object: any) => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((material: THREE.Material) => material.dispose());
  });
  return { nodes, rootId, objectCount: Object.keys(nodes).length - 1, mapId };
}
