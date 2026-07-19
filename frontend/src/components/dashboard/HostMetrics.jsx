import { useEffect, useRef, useState } from "react";
import { fetchJSON } from "@/lib/api";
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";

const MAX = 40;

function humanUptime(sec) {
  if (!sec && sec !== 0) return "…";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
}

function fmtBytes(n) {
  if (!n) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${u[i]}`;
}

export default function HostMetrics() {
  const [series, setSeries] = useState([]);
  const [latest, setLatest] = useState(null);
  const prevNet = useRef(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const m = await fetchJSON("/system/metrics");
        if (!alive) return;
        let rx = 0, tx = 0;
        if (prevNet.current) {
          rx = Math.max(0, m.network.bytes_recv - prevNet.current.bytes_recv);
          tx = Math.max(0, m.network.bytes_sent - prevNet.current.bytes_sent);
        }
        prevNet.current = m.network;
        setLatest({ ...m, rx, tx });
        setSeries((s) => {
          const next = [...s, { t: new Date(m.ts).toLocaleTimeString(), cpu: m.cpu_percent, ram: m.ram.percent }];
          return next.length > MAX ? next.slice(-MAX) : next;
        });
      } catch {}
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  return (
    <section
      data-testid="host-metrics-panel"
      className="rounded-2xl border border-white/5 bg-white/[0.02] p-6"
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">Host Metrics</div>
          <h2 className="mt-1 text-lg text-white">CPU · RAM · Network</h2>
        </div>
        <div className="text-xs text-white/40 font-mono">psutil · 2s</div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="CPU" value={latest ? `${latest.cpu_percent.toFixed(1)}%` : "…"} />
        <Stat label="RAM" value={latest ? `${latest.ram.percent.toFixed(1)}%` : "…"} sub={latest ? `${fmtBytes(latest.ram.used)} / ${fmtBytes(latest.ram.total)}` : ""} />
        <Stat label="Uptime" value={humanUptime(latest?.uptime_seconds)} />
        <Stat label="Load 1m" value={latest ? latest.load_avg[0].toFixed(2) : "…"} sub={latest ? `${latest.cpu_count} cores` : ""} />
      </div>

      <div className="mt-6 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="cpuFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#a78bfa" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="ramFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#67e8f9" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#67e8f9" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="t" stroke="#ffffff30" tick={{ fontSize: 10, fill: "#ffffff60" }} tickLine={false} axisLine={false} minTickGap={40} />
            <YAxis domain={[0, 100]} stroke="#ffffff30" tick={{ fontSize: 10, fill: "#ffffff60" }} tickLine={false} axisLine={false} width={30} />
            <Tooltip
              contentStyle={{ background: "#0a0a0f", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, fontSize: 12 }}
              labelStyle={{ color: "#ffffff80" }}
              itemStyle={{ color: "#fff" }}
            />
            <Area type="monotone" dataKey="cpu" stroke="#a78bfa" strokeWidth={2} fill="url(#cpuFill)" isAnimationActive={false} />
            <Area type="monotone" dataKey="ram" stroke="#67e8f9" strokeWidth={2} fill="url(#ramFill)" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-white/50 font-mono">
        <span>Net ↓ {fmtBytes(latest?.rx ?? 0)}/s</span>
        <span>Net ↑ {fmtBytes(latest?.tx ?? 0)}/s</span>
      </div>
    </section>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[0.18em] text-white/40 font-mono">{label}</div>
      <div className="mt-1 text-xl font-medium text-white">{value}</div>
      {sub ? <div className="mt-0.5 text-[11px] text-white/40 font-mono">{sub}</div> : null}
    </div>
  );
}
