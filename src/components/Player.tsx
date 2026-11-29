import { useEffect, useRef, useState } from 'react';
import { engine } from '../engine/engine';
import { useStore } from '../engine/store';
import type { ProjectData } from '../engine/types';

/** Standalone game runtime (no editor UI). Boots from window.__NOVA_PLAYER__ embedded by Build. */
export default function Player({ data }: { data: ProjectData }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [fps, setFps] = useState(0);
  const logs = useStore((s) => s.logs);
  const build = data.build;

  useEffect(() => {
    useStore.getState().loadProject('player', data);
    engine.attach(ref.current!, { player: true });
    const t = setInterval(() => setFps(engine.stats.fps), 500);
    return () => clearInterval(t);
  }, [data]);

  const errors = logs.filter((l) => l.level === 'error').slice(-3);

  return (
    <div className="fixed inset-0 bg-black">
      <canvas ref={ref} className="w-full h-full block" onContextMenu={(e) => e.preventDefault()} />
      {!started && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 cursor-pointer text-center select-none"
          onClick={() => {
            engine.play();
            setStarted(true);
          }}
        >
          <div className="text-3xl font-bold text-white tracking-wide">{build.productName}</div>
          <div className="text-sm text-gray-400 mt-1">
            {build.companyName} · v{build.version}
          </div>
          <div className="mt-8 px-6 py-2 rounded-full bg-[#2f6fe0] text-white text-sm font-semibold animate-pulse">Click to Play</div>
          <div className="mt-6 text-xs text-gray-500">WASD / Arrow keys to move · Esc releases the mouse</div>
          <div className="absolute bottom-3 text-[10px] text-gray-600">Made with NOVA Engine</div>
        </div>
      )}
      {(build.showFps || build.development) && started && (
        <div className="absolute top-2 left-2 text-[11px] font-mono text-green-300 bg-black/50 px-2 py-1 rounded">{fps.toFixed(0)} FPS</div>
      )}
      {build.development && errors.length > 0 && (
        <div className="absolute bottom-2 left-2 right-2 text-[11px] font-mono text-red-300 bg-black/70 p-2 rounded">
          {errors.map((e) => (
            <div key={e.id}>{e.msg}</div>
          ))}
        </div>
      )}
    </div>
  );
}
