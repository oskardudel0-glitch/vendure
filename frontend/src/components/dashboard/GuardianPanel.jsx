import { Shield, Activity, Network } from "lucide-react";

const iconFor = (role) => {
  if (role === "Prevention") return Shield;
  if (role === "Adaption") return Activity;
  return Network;
};

const statusStyle = {
  online: "text-emerald-300 border-emerald-500/20 bg-emerald-500/10",
  standby: "text-violet-200 border-violet-500/25 bg-violet-500/10",
  alert: "text-amber-300 border-amber-500/25 bg-amber-500/10",
};

export default function GuardianPanel({ guardians }) {
  return (
    <section
      data-testid="guardian-panel"
      className="rounded-2xl border border-white/5 bg-white/[0.02] p-6"
    >
      <div>
        <div className="text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">Guardians</div>
        <h2 className="mt-1 text-lg text-white">Prevention · Adaption · Sandbox</h2>
      </div>
      <ul className="mt-5 space-y-3">
        {guardians.map((g) => {
          const Icon = iconFor(g.role);
          const cls = statusStyle[g.status] ?? statusStyle.standby;
          return (
            <li
              key={g.id}
              data-testid={`guardian-${g.id}`}
              className="flex items-start justify-between gap-4 rounded-xl border border-white/5 bg-black/20 p-4"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/10">
                  <Icon className="h-4 w-4 text-violet-300" />
                </div>
                <div>
                  <div className="text-sm text-white">
                    {g.name} <span className="text-white/40">· {g.role}</span>
                  </div>
                  <div className="mt-1 text-xs text-white/50">{g.note}</div>
                </div>
              </div>
              <div className="text-right">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] ${cls}`}>
                  <span className="h-1 w-1 rounded-full bg-current pulse-dot" />
                  {g.status}
                </span>
                <div className="mt-1 text-[11px] font-mono text-white/50">integrity {(g.integrity * 100).toFixed(1)}%</div>
              </div>
            </li>
          );
        })}
        {guardians.length === 0 && (
          <li className="text-xs text-white/40">Awaiting guardian handshake…</li>
        )}
      </ul>
    </section>
  );
}
