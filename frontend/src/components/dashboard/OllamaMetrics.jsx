import { Cpu } from "lucide-react";

export default function OllamaMetrics({ llm, metrics }) {
  const backend = llm?.backend ?? "…";
  const model = llm?.model ?? "…";
  const endpoint = llm?.endpoint ?? "…";
  const active = backend === "ollama";
  return (
    <section
      data-testid="ollama-metrics-panel"
      className="rounded-2xl border border-white/5 bg-white/[0.02] p-6"
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">LLM Backend</div>
          <h2 className="mt-1 text-lg text-white">{active ? "Ollama (local)" : "Claude (cloud fallback)"}</h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/10">
          <Cpu className="h-4 w-4 text-violet-300" />
        </div>
      </div>

      <dl className="mt-6 space-y-3 text-sm">
        <Row label="model" value={<span className="font-mono">{model}</span>} />
        <Row label="endpoint" value={<span className="font-mono truncate">{endpoint}</span>} />
        <Row label="requests" value={<span className="font-mono">{metrics?.requests ?? 0}</span>} />
        <Row label="tokens out" value={<span className="font-mono">{metrics?.tokens_out ?? 0}</span>} />
        <Row label="last latency" value={<span className="font-mono">{metrics?.last_latency_ms ?? 0} ms</span>} />
      </dl>

      {!active && (
        <div className="mt-5 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-200/90">
          Ollama unreachable in this environment — routing to Claude via Emergent LLM Key.
        </div>
      )}
    </section>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0">
      <dt className="text-[10px] uppercase tracking-[0.18em] text-white/40 font-mono">{label}</dt>
      <dd className="text-sm text-white">{value}</dd>
    </div>
  );
}
