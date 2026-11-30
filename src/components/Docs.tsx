import { useState } from 'react';
import { Modal } from './ui';
import { useStore } from '../engine/store';

const code = (s: string) => (
  <pre className="bg-[#15161a] border border-[#2e3036] rounded p-2.5 text-[11px] leading-relaxed text-gray-200 overflow-auto font-mono whitespace-pre">{s}</pre>
);
const H = ({ children }: { children: React.ReactNode }) => <h3 className="text-sm font-semibold text-gray-100 mt-4 mb-1.5">{children}</h3>;
const P = ({ children }: { children: React.ReactNode }) => <p className="text-xs text-gray-300 leading-relaxed mb-2">{children}</p>;
const Li = ({ children }: { children: React.ReactNode }) => <li className="text-xs text-gray-300 leading-relaxed">{children}</li>;

const TABS = ['Status', 'Scripting API', 'Native architecture', 'Shortcuts'] as const;

export default function Docs() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Status');
  return (
    <Modal title="NOVA Engine — Help & Documentation" onClose={() => useStore.setState({ dialog: null })} width="max-w-4xl">
      <div className="flex gap-1 mb-3 border-b border-[#33363c]">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 text-xs ${tab === t ? 'text-white border-b-2 border-[#4d8dff]' : 'text-gray-400 hover:text-gray-200'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Status' && (
        <div>
          <div className="rounded border border-amber-700/60 bg-amber-900/20 p-3 mb-3">
            <div className="text-xs font-semibold text-amber-300 mb-1">What this is — and is not</div>
            <p className="text-xs text-amber-100/90 leading-relaxed">
              This build of NOVA Engine is a <b>browser-hosted game editor</b> (React + TypeScript + Three.js/WebGL). It was produced inside a web-only sandbox that cannot
              compile C#/C++, link DirectX 12/Vulkan or Jolt Physics, or emit a Windows <code>.exe</code>. It is therefore <b>not</b> the native NOVAEngine.exe described in the
              original specification, and scripts are <b>JavaScript</b>, not C#. Nothing below is simulated: every listed feature runs, and everything not listed is not implemented.
            </p>
          </div>
          <H>Working features</H>
          <ul className="list-disc pl-5 space-y-0.5">
            <Li>Projects: create from 5 templates, open, rename, duplicate, delete, import/export JSON, autosave, undo/redo (100 steps).</Li>
            <Li>Hierarchy: create, rename (double-click), duplicate, delete, group, parent via drag &amp; drop (world transform preserved), enable/disable, search, multi-select (Ctrl/Shift).</Li>
            <Li>Scene view: WebGL2 PBR renderer, orbit/pan/zoom, perspective + orthographic, grid, axis widget, move/rotate/scale gizmos (local/global, snapping), picking, wireframe/shaded, soft shadow maps, ACES tone mapping, image-based ambient light, fog, frustum culling.</Li>
            <Li>Components: Mesh Renderer (primitives + imported GLB/GLTF/OBJ), Light (directional/point/spot), Camera (perspective/ortho), Rigidbody, Box/Sphere Collider, Audio Source (3D spatial), Particle System, procedural Animator, Script.</Li>
            <Li>Physics (custom, axis-aligned): gravity, mass, drag, friction, bounciness, kinematic bodies, triggers, collision events, ray casting, ground detection.</Li>
            <Li>Scripting: Unity-style NovaBehaviour lifecycle (awake/start/update/fixedUpdate/lateUpdate/onCollisionEnter/onTriggerEnter/onDestroy), public fields shown in the Inspector, syntax highlighting, completions, compile errors, runtime errors with stack traces in the Console.</Li>
            <Li>Materials as shared assets with texture maps; prefabs (copy-instantiate); asset import (JS, PNG/JPG/WEBP, GLB/GLTF/OBJ, WAV/MP3/OGG); favorites; drag &amp; drop assets to objects.</Li>
            <Li>Input: keyboard, mouse (pointer-lock look), gamepad left stick, rebindable axes in Project Settings.</Li>
            <Li>Unity-inspired editor shell: File/Edit/Assets/GameObject/Component/Window/Help menu row, Hierarchy on the left, Scene/Game/Script viewport in the center, Inspector on the right, and docked Project/Console/Animation/Animator/Timeline/Profiler panels below.</Li>
            <Li>Animation tools: procedural Animator presets (Spin/Bob/Pulse/Orbit), editable speed and amplitude in the Animation panel, Animator overview, and a timeline-style frame scrubber for inspecting scene tracks. These controls use the existing procedural Animator component.</Li>
            <Li>Console, Profiler (frame graph, script/physics/render ms, draw calls, triangles, heap), resizable panels (layout persisted), editor status bar with object and asset counts.</Li>
            <Li>Build: exports a standalone single-file HTML game that runs without the editor.</Li>
          </ul>
          <H>Not implemented in this build</H>
          <ul className="list-disc pl-5 space-y-0.5">
            <Li>Native Windows executable, C# scripting, DirectX 12/Vulkan, Jolt/PhysX, FBX/TGA/HDR/EXR import, debugger breakpoints/step debugging.</Li>
            <Li>True transform keyframe recording and playback, animation curves, skeletal animation / Animator state machines / blend trees, terrain editor, in-game UI canvas system, light baking/lightmaps/GI, reflection probes, occlusion culling, LOD, post-processing stack, audio mixer/effects, mesh/capsule colliders, joints, prefab overrides/nesting, multiple scenes.</Li>
            <Li>Automated tests and crash reporting.</Li>
          </ul>
        </div>
      )}

      {tab === 'Scripting API' && (
        <div>
          <P>Scripts are JavaScript classes deriving from <code>NovaBehaviour</code>. Public fields of type number/boolean/string appear in the Inspector (prefix with <code>_</code> to hide). The script API mirrors the C# API proposed for the native engine.</P>
          {code(`class WASDMovement extends NovaBehaviour {
  moveSpeed = 5;
  sprintMultiplier = 2;

  update() {
    const x = Input.getAxis("Horizontal");
    const z = -Input.getAxis("Vertical");
    const direction = new Vector3(x, 0, z).normalize();
    let speed = this.moveSpeed;
    if (Input.getKey(KeyCode.LeftShift)) speed *= this.sprintMultiplier;
    this.transform.translate(direction.multiplyScalar(speed * Time.deltaTime));
  }
}`)}
          <H>Lifecycle</H>
          <P><code>awake() · start() · update() · fixedUpdate() · lateUpdate() · onCollisionEnter(other) · onTriggerEnter(other) · onDestroy()</code></P>
          <H>Members</H>
          <ul className="list-disc pl-5 space-y-0.5">
            <Li><code>this.transform</code> — position, worldPosition, localScale, eulerAngles (degrees), forward/right/up, translate(v, "self"|"world"), rotate(x,y,z), lookAt(v), getChild(i), childCount</Li>
            <Li><code>this.gameObject</code> — name, active, setActive(bool), find(name)</Li>
            <Li><code>this.rigidbody</code> — velocity, mass, addForce(v), isGrounded, useGravity (null without a collider)</Li>
            <Li><code>Input</code> — getAxis("Horizontal"|"Vertical"|"Mouse X"|"Mouse Y"), getKey/getKeyDown/getKeyUp(KeyCode.X), getMouseButton(n)</Li>
            <Li><code>Time</code> — deltaTime, fixedDeltaTime, time, frameCount</Li>
            <Li><code>Physics.raycast(origin, direction, maxDistance)</code> → {'{ name, distance, point } | null'}</Li>
            <Li><code>GameObject.find(name)</code>, <code>Debug.log/warn/error</code>, <code>Mathf</code>, <code>Vector3</code>, <code>Quaternion</code> (three.js math types)</Li>
          </ul>
          <H>Example: trigger pickup</H>
          {code(`class Pickup extends NovaBehaviour {
  label = "Coin";
  onTriggerEnter(other) {
    Debug.log(this.label + " collected by " + other.name);
    this.gameObject.setActive(false);
  }
}`)}
        </div>
      )}

      {tab === 'Native architecture' && (
        <div>
          <P>The recommended architecture for a real native NOVAEngine.exe (not built here). The data model, component schema, script API and project format in this web build were designed to map onto it.</P>
          <ul className="list-disc pl-5 space-y-1">
            <Li><b>Editor shell</b> — C# / .NET 8 with Dear ImGui (docking branch) via ImGui.NET; project manager, hierarchy, inspector, asset browser, console, profiler.</Li>
            <Li><b>Renderer</b> — C++ RHI over Direct3D 12 (Vulkan backend later); clustered forward+ PBR, cascaded shadow maps, HDR + tone mapping, GPU instancing, frustum + HZB occlusion culling.</Li>
            <Li><b>Physics</b> — Jolt Physics (MIT) wrapped in a C ABI; rigid bodies, character controller, joints, layers, ray/shape casts.</Li>
            <Li><b>Scripting</b> — host the .NET runtime (hostfxr) in the player; user C# compiled with Roslyn into collectible AssemblyLoadContexts for hot reload; debugging via the netcoredbg / DAP protocol.</Li>
            <Li><b>Assets</b> — Assimp / cgltf for FBX/OBJ/glTF, stb_image/tinyexr for textures, miniaudio for audio; content-addressed cache with .meta GUIDs; background import on a job system.</Li>
            <Li><b>Project format</b> — human-readable YAML/JSON scenes &amp; prefabs (this build already saves JSON), binary packed archives for builds.</Li>
            <Li><b>Build</b> — editor invokes the prebuilt Player.exe, packs scenes + assets into a .pak, copies the .NET runtime, stamps icon/version resources.</Li>
          </ul>
          <H>WASDMovement.cs (native API target)</H>
          {code(`using NovaEngine;

public class WASDMovement : NovaBehaviour
{
    public float moveSpeed = 5f;
    public float sprintMultiplier = 2f;

    public override void Update()
    {
        float x = Input.GetAxis("Horizontal");
        float z = Input.GetAxis("Vertical");
        Vector3 direction = new Vector3(x, 0, z).Normalized;
        float speed = moveSpeed;
        if (Input.GetKey(KeyCode.LeftShift)) speed *= sprintMultiplier;
        Transform.Translate(direction * speed * Time.DeltaTime);
    }
}`)}
          <P>This C# file is documentation only — it cannot execute in this build.</P>
        </div>
      )}

      {tab === 'Shortcuts' && (
        <table className="text-xs text-gray-300">
          <tbody>
            {[
              ['W / E / R', 'Move / Rotate / Scale gizmo'], ['F', 'Focus selection'], ['Delete', 'Delete selection'], ['Ctrl+D', 'Duplicate'], ['Ctrl+G', 'Group selection'],
              ['Ctrl+Z / Ctrl+Y', 'Undo / Redo'], ['Ctrl+S', 'Save project'], ['LMB drag / RMB drag / Wheel', 'Orbit / Pan / Zoom (Scene view)'], ['Ctrl/Shift+Click', 'Multi-select'],
              ['Double-click name', 'Rename object'], ['Esc', 'Release mouse capture in Game view'],
            ].map(([k, v]) => (
              <tr key={k}>
                <td className="pr-6 py-1 font-mono text-gray-100">{k}</td>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
}
