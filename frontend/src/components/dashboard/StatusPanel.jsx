function humanUptime(sec) {
  if (!sec && sec !== 0) return "…";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
}

export default function StatusPanel({ status }) {
  const items = [
    { k: "phase", v: status?.phase ?? "…" },
    { k: "core state", v: status?.core_state ?? "…", accent: status?.core_state === "online" },
    { k: "init cycle", v: status ? `${status.init_cycle}s` : "…" },
    { k: "data integrity", v: status ? `${(status.data_integrity * 100).toFixed(2)}%` : "…" },
    { k: "host", v: status?.host?.hostname ?? "…" },
    { k: "platform", v: status?.host?.platform ?? "…" },
  ];
  return (
    <section
      data-testid="status-panel"
      className="rounded-2xl border border-white/5 bg-white/[0.02] p-6"
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">System Status</div>
          <h2 className="mt-1 text-lg text-white">Core assessment</h2>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-xs text-violet-200">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400 pulse-dot" />
          Theta-7 Standby
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
        {items.map((it) => (
          <div key={it.k}>
            <div className="text-[10px] uppercase tracking-[0.18em] text-white/40 font-mono">{it.k}</div>
            <div className={`mt-1 text-sm ${it.accent ? "text-violet-200" : "text-white"}`}>{String(it.v)}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
