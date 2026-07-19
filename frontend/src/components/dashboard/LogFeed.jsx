import { useEffect, useRef, useState } from "react";
import { fetchJSON } from "@/lib/api";

const levelColor = {
  info: "text-violet-300",
  warn: "text-amber-300",
  error: "text-rose-400",
  debug: "text-white/40",
};

export default function LogFeed() {
  const [logs, setLogs] = useState([]);
  const scrollRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const l = await fetchJSON("/system/logs?limit=80");
        if (alive) setLogs(l);
      } catch {}
    };
    tick();
    const id = setInterval(tick, 2500);
    return () => { alive = false; clearInterval(id); };
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [logs]);

  return (
    <section
      data-testid="log-feed"
      className="rounded-2xl border border-white/10 bg-black flex flex-col h-[calc(100vh-9rem)] min-h-[560px]"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-white/50 font-mono">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400 pulse-dot" />
          sorae://live-logs
        </div>
        <div className="text-[10px] font-mono text-white/30">{logs.length} lines</div>
      </div>
      <div ref={scrollRef} className="terminal-scroll flex-1 overflow-y-auto p-4 font-mono text-[11px] leading-relaxed">
        {logs.map((l) => (
          <div key={l.id} className="flex gap-2 text-white/70">
            <span className="text-white/30">{new Date(l.ts).toLocaleTimeString()}</span>
            <span className={levelColor[l.level] ?? "text-white/40"}>[{l.level}]</span>
            <span className="text-white/40">{l.source}</span>
            <span className="text-white/80">{l.message}</span>
          </div>
        ))}
        {logs.length === 0 && <div className="text-white/30">waiting for first heartbeat…</div>}
      </div>
    </section>
  );
}
