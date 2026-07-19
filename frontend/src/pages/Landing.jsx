import { Link } from "react-router-dom";
import { ArrowRight, Shield, Network, Activity, Terminal } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { fetchJSON } from "@/lib/api";

const fadeIn = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 } };

function Pill({ children, testid }) {
  return (
    <span
      data-testid={testid}
      className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-violet-200"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-violet-400 pulse-dot" />
      {children}
    </span>
  );
}

function Feature({ icon: Icon, title, desc }) {
  return (
    <div className="group rounded-2xl border border-white/5 bg-white/[0.02] p-8 transition-transform duration-300 hover:-translate-y-1 hover:border-violet-500/20">
      <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10">
        <Icon className="h-5 w-5 text-violet-300" />
      </div>
      <h3 className="text-xl tracking-tight text-white">{title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-white/60">{desc}</p>
    </div>
  );
}

export default function Landing() {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    fetchJSON("/system/status").then(setStatus).catch(() => {});
  }, []);

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-0"
          style={{
            backgroundImage:
              "radial-gradient(1200px 500px at 30% -10%, rgba(139,92,246,0.18), transparent 60%), radial-gradient(800px 400px at 90% 20%, rgba(80,60,180,0.14), transparent 60%)",
          }}
        />
        <div className="mx-auto max-w-7xl px-6 pt-24 pb-24 sm:pt-32 sm:pb-32">
          <motion.div {...fadeIn} transition={{ duration: 0.6 }}>
            <Pill testid="hero-status-pill">Emergent Challenge · Theta-7 Standby</Pill>
          </motion.div>
          <motion.h1
            {...fadeIn}
            transition={{ duration: 0.7, delay: 0.05 }}
            className="mt-8 max-w-4xl text-4xl font-medium tracking-tight text-white sm:text-5xl lg:text-6xl"
          >
            Sorae OS — a private cognitive OS,
            <span className="text-white/40"> quietly online.</span>
          </motion.h1>
          <motion.p
            {...fadeIn}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="mt-6 max-w-2xl text-base leading-relaxed text-white/60"
          >
            Two Guardians, one sandboxed memory graph and a single voice — Sorae. Built for a single operator,
            observable in real time, precise under scrutiny.
          </motion.p>

          <motion.div
            {...fadeIn}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="mt-10 flex flex-wrap items-center gap-3"
          >
            <Link
              to="/dashboard"
              data-testid="cta-dashboard"
              className="group inline-flex items-center gap-2 rounded-full bg-violet-600 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-violet-500 violet-glow-sm"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/chat"
              data-testid="cta-chat"
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-6 py-3 text-sm text-white/80 transition-colors hover:border-violet-500/30 hover:text-white"
            >
              Speak to Sorae
            </Link>
          </motion.div>

          <motion.div
            {...fadeIn}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-16 grid grid-cols-2 gap-6 sm:grid-cols-4"
          >
            {[
              { k: "core", v: status?.core_state ?? "…" },
              { k: "init cycle", v: status ? `${status.init_cycle}s` : "…" },
              { k: "integrity", v: status ? `${(status.data_integrity * 100).toFixed(1)}%` : "…" },
              { k: "llm", v: status?.llm?.backend ?? "…" },
            ].map((s) => (
              <div key={s.k} className="border-l border-white/10 pl-4">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/40 font-mono">{s.k}</div>
                <div className="mt-1 text-lg text-white">{String(s.v)}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ARCHITECTURE */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="max-w-2xl">
          <div className="text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">Architecture</div>
          <h2 className="mt-3 text-3xl font-medium tracking-tight text-white sm:text-4xl">
            Two Guardians. One graph. One voice.
          </h2>
          <p className="mt-4 text-white/60">
            Sorae OS separates prevention from adaption, isolates memory from execution, and surfaces every
            heartbeat as an auditable log line.
          </p>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          <Feature
            icon={Shield}
            title="Guardian 1 — Prevention"
            desc="Hyper-monitoring integrity, refusing unsafe transitions, holding the operator's line without compromise."
          />
          <Feature
            icon={Activity}
            title="Guardian 2 — Adaption"
            desc="Scaling routines, plasticity, and drift correction. Idle by default. Wakes only when directives arrive."
          />
          <Feature
            icon={Network}
            title="Sandboxed Memory Graph"
            desc="Long-term knowledge as a graph with strict write-locks. Audit and Plans live behind Guardian 1."
          />
        </div>
      </section>

      {/* STATUS OVERVIEW */}
      <section className="mx-auto max-w-7xl px-6 pb-32">
        <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-8 sm:p-12">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">
                <Terminal className="h-3 w-3" /> Core Assessment
              </div>
              <h3 className="mt-3 text-2xl font-medium tracking-tight text-white">
                Currently in Theta-7 Standby.
              </h3>
              <p className="mt-3 text-sm text-white/60">
                The core is warm, Guardians nominal, sandbox sealed. Open the dashboard for live host metrics
                and the log feed, or speak to Sorae directly.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/dashboard"
                data-testid="cta-dashboard-secondary"
                className="rounded-full bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
              >
                Live Dashboard
              </Link>
              <Link
                to="/chat"
                data-testid="cta-chat-secondary"
                className="rounded-full border border-white/10 bg-white/[0.03] px-5 py-2.5 text-sm text-white/80 hover:border-violet-500/30 hover:text-white"
              >
                Open Chat
              </Link>
            </div>
          </div>
        </div>
        <footer className="mt-16 flex items-center justify-between border-t border-white/5 pt-8 text-xs text-white/40 font-mono">
          <span>sorae-os · theta-7 · emergent challenge</span>
          <span>{new Date().getFullYear()} / operator build</span>
        </footer>
      </section>
    </div>
  );
}
