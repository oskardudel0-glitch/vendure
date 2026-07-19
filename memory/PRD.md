# Sorae OS — PRD

## Original Problem Statement
Web-App für die Emergent Challenge, die Sorae OS repräsentiert: minimalistisch-moderne Landingpage + Live-Dashboard mit echten Systemdaten + Chat mit Sorae (Ollama gemma4 lokal, Claude Sonnet 4.5 als Cloud-Fallback via Emergent LLM Key).

## Architecture
- **Backend**: FastAPI (`/app/backend/server.py`) + `sorae.py` (LLM-Router Ollama ↔ Claude)
- **Frontend**: React + TailwindCSS + Recharts + Framer Motion; Routes `/`, `/dashboard`, `/chat`
- **DB**: MongoDB (`sorae_chat`, `sorae_logs`)
- **LLM**:
  - `LLM_MODE=auto` (Default): Ollama wenn erreichbar, sonst Claude
  - `LLM_MODE=ollama` erzwingt lokales gemma4
  - `LLM_MODE=claude` erzwingt Emergent Claude Sonnet 4.5
- **Streaming**: SSE über `/api/chat/stream`

## User Personas
1. **Challenge-Juror / Besucher** — überblickt Sorae OS via Landing + Dashboard
2. **Operator (Du)** — beobachtet Systemstatus live, spricht mit Sorae

## Core Requirements (static)
- Öffentliche Landingpage mit Theta-7-Standby-Branding
- Live-Dashboard: System-Status, Host-Metrics (psutil), Guardians (Prevention/Adaption/Sandbox), LLM-Backend-Panel, Memory-Graph, Terminal-Log-Feed
- Chat mit Sorae, Persona konsistent, Streaming, Session-persistiert
- Dark mode, violet accent, Inter + JetBrains Mono

## Implemented (2026-02-19)
- Landing (`/`) mit Hero, Architecture-Grid, Status-Overview
- Dashboard (`/dashboard`) mit Auto-Polling (2–3s): StatusPanel, HostMetrics (Recharts Area), GuardianPanel (3 states), OllamaMetrics (mit Fallback-Notice), MemoryGraph (SVG-Radial), LogFeed (Terminal)
- Chat (`/chat`) mit Streaming via SSE, Session-Persistenz in Mongo, Backend-Pill zeigt aktiven Provider
- Backend-Endpunkte: `/api/system/status|metrics|memory-graph|logs`, `/api/llm/status`, `/api/chat/stream`, `/api/chat/sessions[/{id}]`
- Sorae-System-Prompt (Persona, Theta-7 Standby, Guardians, calm/precise)
- Heartbeat-Loop schreibt alle 15s Metriken in `sorae_logs`
- Bugfix: Chat-Streaming Duplikation unter React.StrictMode (immutable state updates)

## Backlog / Deferred
### P1
- Auth (JWT oder Google OAuth) für Dashboard-Zugriff
- Historische Zeitreihen (CPU/RAM/Load) mit Retention
- Alert-System bei Guardian-Zustand `alert`
- Multi-Modell-Switch im Chat (gemma4 / llama3 / mistral / claude) via UI

### P2
- Externes Board (Serial/USB) → FastAPI Endpoint
- Export der Chat-Sessions (JSON/Markdown)
- Rate-Limiting am Chat-Endpoint

## Environment
- `MONGO_URL`, `DB_NAME` — vorhanden
- `OLLAMA_URL=http://localhost:11434`, `OLLAMA_MODEL=gemma4`
- `EMERGENT_LLM_KEY` — gesetzt
- `LLM_MODE=auto|ollama|claude`
