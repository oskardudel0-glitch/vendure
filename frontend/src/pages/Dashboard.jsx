import { useEffect, useState } from "react";
import { fetchJSON } from "@/lib/api";
import HostMetrics from "@/components/dashboard/HostMetrics";
import GuardianPanel from "@/components/dashboard/GuardianPanel";
import OllamaMetrics from "@/components/dashboard/OllamaMetrics";
import LogFeed from "@/components/dashboard/LogFeed";
import MemoryGraph from "@/components/dashboard/MemoryGraph";
import StatusPanel from "@/components/dashboard/StatusPanel";

export default function Dashboard() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const s = await fetchJSON("/system/status");
        if (alive) setStatus(s);
      } catch (e) {
        /* ignore */
      }
    };
    load();
    const id = setInterval(load, 3000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">Live Operational View</div>
          <h1 className="mt-2 text-3xl font-medium tracking-tight text-white">Dashboard</h1>
        </div>
        <div className="text-xs font-mono text-white/40" data-testid="dashboard-timestamp">
          {new Date().toLocaleTimeString()}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <StatusPanel status={status} />
          <HostMetrics />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <GuardianPanel guardians={status?.guardians ?? []} />
            <OllamaMetrics llm={status?.llm} metrics={status?.session_metrics} />
          </div>
          <MemoryGraph />
        </div>
        <div className="lg:col-span-1">
          <LogFeed />
        </div>
      </div>
    </div>
  );
}
