import { useEffect, useState } from "react";
import { fetchJSON } from "@/lib/api";

const groupColor = {
  core: "#a78bfa",
  guardian: "#67e8f9",
  memory: "#c4b5fd",
  sandbox: "#f0abfc",
};

function layoutNodes(nodes) {
  // simple radial layout: core at center, others around
  const cx = 260, cy = 170, r = 130;
  const others = nodes.filter((n) => n.group !== "core");
  const positions = {};
  const core = nodes.find((n) => n.group === "core");
  if (core) positions[core.id] = { x: cx, y: cy };
  others.forEach((n, i) => {
    const angle = (i / others.length) * Math.PI * 2 - Math.PI / 2;
    positions[n.id] = { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  });
  return positions;
}

export default function MemoryGraph() {
  const [data, setData] = useState({ nodes: [], edges: [] });

  useEffect(() => {
    fetchJSON("/system/memory-graph").then(setData).catch(() => {});
  }, []);

  const pos = layoutNodes(data.nodes);

  return (
    <section
      data-testid="memory-graph-panel"
      className="rounded-2xl border border-white/5 bg-white/[0.02] p-6"
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">Memory Graph</div>
          <h2 className="mt-1 text-lg text-white">Sandboxed knowledge topology</h2>
        </div>
        <div className="text-xs text-white/40 font-mono">{data.nodes.length} nodes · {data.edges.length} edges</div>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-white/5 bg-black/40">
        <svg viewBox="0 0 520 340" className="w-full h-[340px]">
          <defs>
            <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* edges */}
          {data.edges.map((e, i) => {
            const a = pos[e.from]; const b = pos[e.to];
            if (!a || !b) return null;
            return (
              <line
                key={i}
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke="rgba(167,139,250,0.25)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            );
          })}
          {/* nodes */}
          {data.nodes.map((n) => {
            const p = pos[n.id]; if (!p) return null;
            const color = groupColor[n.group] ?? "#fff";
            const isCore = n.group === "core";
            return (
              <g key={n.id}>
                {isCore && <circle cx={p.x} cy={p.y} r={40} fill="url(#coreGlow)" />}
                <circle cx={p.x} cy={p.y} r={isCore ? 10 : 6} fill={color} opacity={0.9} />
                <circle cx={p.x} cy={p.y} r={isCore ? 14 : 10} fill="none" stroke={color} strokeOpacity={0.3} />
                <text x={p.x} y={p.y + (isCore ? 26 : 20)} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.7)" fontFamily="JetBrains Mono">
                  {n.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
