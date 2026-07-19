import { Link, useLocation } from "react-router-dom";
import { Cpu } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Nav() {
  const loc = useLocation();
  const items = [
    { to: "/", label: "Overview" },
    { to: "/dashboard", label: "Dashboard" },
    { to: "/chat", label: "Chat" },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-3" data-testid="nav-brand">
          <div className="relative">
            <div className="h-8 w-8 rounded-lg border border-violet-500/30 bg-violet-500/10 flex items-center justify-center">
              <Cpu className="h-4 w-4 text-violet-300" />
            </div>
            <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-violet-400 pulse-dot" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-medium tracking-tight">Sorae OS</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-white/40 font-mono">Theta-7 Standby</div>
          </div>
        </Link>
        <nav className="flex items-center gap-1">
          {items.map((it) => {
            const active = loc.pathname === it.to;
            return (
              <Link
                key={it.to}
                to={it.to}
                data-testid={`nav-link-${it.label.toLowerCase()}`}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm transition-colors",
                  active
                    ? "bg-violet-500/15 text-violet-200 border border-violet-500/25"
                    : "text-white/60 hover:text-white hover:bg-white/5 border border-transparent"
                )}
              >
                {it.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
