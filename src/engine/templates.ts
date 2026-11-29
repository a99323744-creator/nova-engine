import type { Asset, Comp, GNode, ProjectData, Vec3 } from './types';
import { DEFAULT_BUILD, DEFAULT_ENV, DEFAULT_SETTINGS } from './types';
import { COMP_DEFS } from './components';

export const uid = () => Math.random().toString(36).slice(2, 10);

export const SCRIPT_WASD = `// WASDMovement — attach to any GameObject.
// Public fields (number / boolean / string) appear in the Inspector.
class WASDMovement extends NovaBehaviour {
  moveSpeed = 5;
  sprintMultiplier = 2;

  update() {
    const x = Input.getAxis("Horizontal");
    const z = -Input.getAxis("Vertical"); // forward is -Z
    const direction = new Vector3(x, 0, z).normalize();

    let speed = this.moveSpeed;
    if (Input.getKey(KeyCode.LeftShift)) speed *= this.sprintMultiplier;

    this.transform.translate(direction.multiplyScalar(speed * Time.deltaTime));
  }
}
`;

export const SCRIPT_SPINNER = `class Spinner extends NovaBehaviour {
  degreesPerSecond = 90;

  update() {
    this.transform.rotate(0, this.degreesPerSecond * Time.deltaTime, 0);
  }
}
`;

export const SCRIPT_FOLLOW = `// Third-person follow camera. Attach to the camera object.
class CameraFollow extends NovaBehaviour {
  targetName = "Player";
  offsetX = 0;
  offsetY = 4;
  offsetZ = 7;
  smoothing = 6;

  lateUpdate() {
    const target = GameObject.find(this.targetName);
    if (!target) return;
    const goal = target.transform.worldPosition.add(new Vector3(this.offsetX, this.offsetY, this.offsetZ));
    const t = Mathf.clamp01(this.smoothing * Time.deltaTime);
    this.transform.position.lerp(goal, t);
    this.transform.lookAt(target.transform.worldPosition);
  }
}
`;

export const SCRIPT_FPS = `// First-person controller. Click the Game view to capture the mouse (Esc releases it).
class FirstPersonController extends NovaBehaviour {
  moveSpeed = 5;
  sprintMultiplier = 1.8;
  lookSensitivity = 1.5;
  _pitch = 0;

  start() {
    this._cam = this.transform.getChild(0);
    if (!this._cam) Debug.warn("FirstPersonController: add a camera as a child object.");
  }

  update() {
    // Look
    this.transform.rotate(0, -Input.getAxis("Mouse X") * this.lookSensitivity, 0);
    this._pitch = Mathf.clamp(this._pitch + Input.getAxis("Mouse Y") * this.lookSensitivity, -85, 85);
    if (this._cam) this._cam.eulerAngles = new Vector3(this._pitch, 0, 0);

    // Move
    const dir = new Vector3(Input.getAxis("Horizontal"), 0, -Input.getAxis("Vertical")).normalize();
    let speed = this.moveSpeed;
    if (Input.getKey(KeyCode.LeftShift)) speed *= this.sprintMultiplier;
    this.transform.translate(dir.multiplyScalar(speed * Time.deltaTime));
  }
}
`;

export const SCRIPT_PICKUP = `// Trigger example: logs a message and hides the pickup when something enters it.
class Pickup extends NovaBehaviour {
  label = "Coin";

  onTriggerEnter(other) {
    Debug.log(this.label + " collected by " + other.name);
    this.gameObject.setActive(false);
  }
}
`;

const mat = (id: string, name: string, color: string, metallic = 0, roughness = 0.6, emissive = '#000000'): Asset => ({
  id,
  name,
  type: 'material',
  data: { color, metallic, roughness, emissive, emissiveIntensity: 1, opacity: 1, mapId: '' },
});

export const defaultAssets = (): Asset[] => [
  { id: 'script_wasd', name: 'WASDMovement', type: 'script', content: SCRIPT_WASD },
  { id: 'script_spin', name: 'Spinner', type: 'script', content: SCRIPT_SPINNER },
  { id: 'script_follow', name: 'CameraFollow', type: 'script', content: SCRIPT_FOLLOW },
  { id: 'script_fps', name: 'FirstPersonController', type: 'script', content: SCRIPT_FPS },
  { id: 'script_pickup', name: 'Pickup', type: 'script', content: SCRIPT_PICKUP },
  mat('mat_player', 'PlayerBlue', '#3b82f6', 0.1, 0.4),
  mat('mat_ground', 'Ground', '#4b5563', 0, 0.9),
  mat('mat_crate', 'Crate', '#b7791f', 0, 0.8),
  mat('mat_gold', 'Gold', '#ffd24a', 1, 0.25),
  mat('mat_glow', 'Glow', '#111111', 0, 0.5, '#22d3ee'),
];

export function mkComp(type: string, over: Record<string, any> = {}): Comp {
  return { id: uid(), type, enabled: true, props: { ...JSON.parse(JSON.stringify(COMP_DEFS[type].defaults)), ...over } };
}

export interface NodeSpec {
  name: string;
  pos?: Vec3;
  rot?: Vec3;
  scale?: Vec3;
  comps?: Comp[];
  children?: NodeSpec[];
  active?: boolean;
}

export function buildNodes(specs: NodeSpec[]) {
  const nodes: Record<string, GNode> = {};
  const rootIds: string[] = [];
  const make = (s: NodeSpec, parent: string | null): string => {
    const id = uid();
    nodes[id] = {
      id,
      name: s.name,
      parent,
      children: [],
      active: s.active ?? true,
      position: s.pos ?? [0, 0, 0],
      rotation: s.rot ?? [0, 0, 0],
      scale: s.scale ?? [1, 1, 1],
      comps: s.comps ?? [],
    };
    nodes[id].children = (s.children ?? []).map((c) => make(c, id));
    return id;
  };
  specs.forEach((s) => rootIds.push(make(s, null)));
  return { nodes, rootIds };
}

const mesh = (shape: string, materialId = '', extra: Record<string, any> = {}) => mkComp('MeshRenderer', { shape, materialId, ...extra });
const sun = () => ({
  name: 'Directional Light',
  pos: [0, 10, 0] as Vec3,
  rot: [-50, 30, 0] as Vec3,
  comps: [mkComp('Light', { kind: 'directional', intensity: 3, castShadow: true })],
});
const ground = (): NodeSpec => ({
  name: 'Ground',
  pos: [0, -0.25, 0],
  scale: [30, 0.5, 30],
  comps: [mesh('cube', 'mat_ground'), mkComp('Collider', { friction: 0.8, bounciness: 0 })],
});

function playground(player: NodeSpec, cameraSpec: NodeSpec | null): NodeSpec[] {
  const crate = (x: number, y: number, z: number): NodeSpec => ({
    name: 'Crate',
    pos: [x, y, z],
    comps: [mesh('cube', 'mat_crate'), mkComp('Rigidbody', { mass: 1 }), mkComp('Collider')],
  });
  const out: NodeSpec[] = [
    sun(),
    ground(),
    player,
    crate(3, 0.5, -2),
    crate(3, 1.6, -2),
    crate(-3, 0.5, -3),
    {
      name: 'Bouncy Ball',
      pos: [-1.5, 5, -2],
      scale: [1, 1, 1],
      comps: [mesh('sphere', 'mat_gold'), mkComp('Rigidbody', { mass: 0.5 }), mkComp('Collider', { shape: 'sphere', bounciness: 0.85 })],
    },
    {
      name: 'Spinning Torus',
      pos: [0, 2.5, -6],
      scale: [2, 2, 2],
      comps: [mesh('torus', 'mat_glow'), mkComp('Script', { scriptId: 'script_spin', vars: {} })],
    },
    {
      name: 'Coin Trigger',
      pos: [5, 0.6, 2],
      scale: [0.6, 0.6, 0.6],
      comps: [mesh('cylinder', 'mat_gold'), mkComp('Collider', { isTrigger: true }), mkComp('Animator', { preset: 'bob' }), mkComp('Script', { scriptId: 'script_pickup', vars: {} })],
    },
    {
      name: 'Torch',
      pos: [-6, 0.2, 3],
      comps: [mkComp('ParticleSystem')],
    },
    {
      name: 'Point Light',
      pos: [-6, 2.5, 3],
      comps: [mkComp('Light', { kind: 'point', color: '#ffb066', intensity: 30, range: 15, castShadow: false })],
    },
  ];
  if (cameraSpec) out.unshift(cameraSpec);
  return out;
}

export type TemplateId = 'empty' | '3d' | '2d' | 'fps' | 'tps';
export const TEMPLATES: { id: TemplateId; name: string; desc: string }[] = [
  { id: '3d', name: '3D Game', desc: 'Physics playground with a WASD-controlled player, triggers, particles and lights.' },
  { id: 'fps', name: 'First-Person Game', desc: 'Camera mounted on a mouse-look + WASD controller.' },
  { id: 'tps', name: 'Third-Person Game', desc: 'Player with a smooth follow camera.' },
  { id: '2d', name: '2D Game', desc: 'Orthographic camera with flat sprites and WASD movement.' },
  { id: 'empty', name: 'Empty Project', desc: 'Just a camera and a light.' },
];

export function createProjectData(name: string, template: TemplateId): ProjectData {
  let specs: NodeSpec[];
  const player = (extra: Comp[] = []): NodeSpec => ({
    name: 'Player',
    pos: [0, 0.5, 0],
    comps: [
      mesh('cube', 'mat_player'),
      mkComp('Rigidbody', { isKinematic: true }),
      mkComp('Collider'),
      mkComp('Script', { scriptId: 'script_wasd', vars: {} }),
      ...extra,
    ],
  });
  const mainCam = (extra: Partial<NodeSpec> = {}): NodeSpec => ({
    name: 'Main Camera',
    pos: [0, 5, 10],
    rot: [-22, 0, 0],
    comps: [mkComp('Camera')],
    ...extra,
  });
  switch (template) {
    case 'empty':
      specs = [mainCam({ pos: [0, 2, 6], rot: [-10, 0, 0] }), sun()];
      break;
    case 'fps':
      specs = playground(
        {
          name: 'Player',
          pos: [0, 0.9, 6],
          scale: [0.8, 1.8, 0.8],
          comps: [mkComp('Rigidbody', { isKinematic: true }), mkComp('Collider'), mkComp('Script', { scriptId: 'script_fps', vars: {} })],
          children: [{ name: 'Main Camera', pos: [0, 0.35, 0], scale: [1.25, 0.555, 1.25], comps: [mkComp('Camera', { fov: 70 })] }],
        },
        null
      );
      break;
    case 'tps':
      specs = playground(player(), mainCam({ comps: [mkComp('Camera'), mkComp('Script', { scriptId: 'script_follow', vars: {} })] }));
      break;
    case '2d': {
      const spr = (n: string, p: Vec3, s: Vec3, m: string, extra: Comp[] = []): NodeSpec => ({
        name: n,
        pos: p,
        scale: s,
        comps: [mesh('cube', m), ...extra],
      });
      specs = [
        { name: 'Main Camera', pos: [0, 2, 12], comps: [mkComp('Camera', { orthographic: true, orthoSize: 6 })] },
        sun(),
        spr('Floor', [0, -3, 0], [20, 1, 0.5], 'mat_ground', [mkComp('Collider')]),
        spr('Player', [0, 0, 0], [1, 1, 0.5], 'mat_player', [mkComp('Rigidbody', { isKinematic: true }), mkComp('Collider'), mkComp('Script', { scriptId: 'script_wasd', vars: {} })]),
        spr('Block', [3, 2, 0], [1, 1, 0.5], 'mat_crate', [mkComp('Rigidbody'), mkComp('Collider')]),
        spr('Coin', [-4, -2, 0], [0.6, 0.6, 0.3], 'mat_gold', [mkComp('Animator', { preset: 'spin' })]),
      ];
      break;
    }
    default:
      specs = playground(player(), mainCam());
  }
  const { nodes, rootIds } = buildNodes(specs);
  return {
    name,
    nodes,
    rootIds,
    assets: defaultAssets(),
    env: { ...DEFAULT_ENV },
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    build: { ...DEFAULT_BUILD, productName: name },
  };
}
