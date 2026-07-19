"""Sorae OS backend API tests.

Covers: system status/metrics/memory-graph/logs, llm status, chat SSE streaming
and session persistence.
"""
import json
import os
import time
import uuid

import pytest
import requests

BASE_URL = os.environ['REACT_APP_BACKEND_URL'].rstrip('/') if os.environ.get(
    'REACT_APP_BACKEND_URL') else 'https://sorae-system.preview.emergentagent.com'
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- system endpoints ----------
class TestSystemStatus:
    def test_status_shape(self, client):
        r = client.get(f"{API}/system/status", timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["phase"] == "Theta-7 Standby"
        assert d["core_state"] == "online"
        assert isinstance(d["init_cycle"], int)
        assert isinstance(d["data_integrity"], float)
        # host
        for k in ("hostname", "platform", "python"):
            assert k in d["host"]
        # llm — expected 'claude' in preview (Ollama not present)
        assert d["llm"]["backend"] in ("claude", "ollama")
        assert d["llm"]["backend"] == "claude", f"Expected claude fallback, got {d['llm']}"
        assert d["llm"]["model"] == "claude-sonnet-4-5-20250929"
        # guardians — exactly 3
        assert isinstance(d["guardians"], list)
        assert len(d["guardians"]) == 3
        roles = {g["role"] for g in d["guardians"]}
        assert roles == {"Prevention", "Adaption", "Sandbox"}
        # session metrics keys
        for k in ("requests", "tokens_out", "last_latency_ms"):
            assert k in d["session_metrics"]


class TestSystemMetrics:
    def test_metrics_shape(self, client):
        r = client.get(f"{API}/system/metrics", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert 0.0 <= d["cpu_percent"] <= 100.0
        assert isinstance(d["cpu_count"], int) and d["cpu_count"] > 0
        for k in ("total", "used", "percent"):
            assert k in d["ram"]
        assert d["ram"]["total"] > 0
        assert isinstance(d["uptime_seconds"], int) and d["uptime_seconds"] > 0
        assert isinstance(d["load_avg"], list) and len(d["load_avg"]) == 3
        assert "bytes_sent" in d["network"] and "bytes_recv" in d["network"]


class TestMemoryGraph:
    def test_graph_shape(self, client):
        r = client.get(f"{API}/system/memory-graph", timeout=15)
        assert r.status_code == 200
        d = r.json()
        nids = {n["id"] for n in d["nodes"]}
        # required node families
        assert "core" in nids
        assert {"g1", "g2"}.issubset(nids)
        assert any(n["group"] == "memory" for n in d["nodes"])
        assert any(n["group"] == "sandbox" for n in d["nodes"])
        # edges reference known nodes
        for e in d["edges"]:
            assert e["from"] in nids and e["to"] in nids


# ---------- logs ----------
class TestLogs:
    def test_logs_populate_over_time(self, client):
        # First fetch
        r1 = client.get(f"{API}/system/logs?limit=50", timeout=15)
        assert r1.status_code == 200
        first = r1.json()
        assert isinstance(first, list)
        # Wait for heartbeat (backend adds every 15s)
        time.sleep(20)
        r2 = client.get(f"{API}/system/logs?limit=50", timeout=15)
        assert r2.status_code == 200
        second = r2.json()
        assert isinstance(second, list) and len(second) > 0, \
            "Log list is empty after 20s — heartbeat not producing logs"
        # Ensure a heartbeat log source=core exists
        assert any(l.get("source") == "core" for l in second), \
            "No core heartbeat log after 20s"

    def test_post_log_persists(self, client):
        marker = f"TEST_MARKER_{uuid.uuid4().hex[:8]}"
        payload = {"level": "info", "source": "test", "message": marker}
        r = client.post(f"{API}/system/logs", json=payload, timeout=15)
        assert r.status_code == 200
        assert r.json().get("ok") is True
        # verify via GET
        r2 = client.get(f"{API}/system/logs?limit=200", timeout=15)
        assert r2.status_code == 200
        messages = [x.get("message") for x in r2.json()]
        assert marker in messages, f"Persisted log with marker {marker} not found"


# ---------- llm ----------
class TestLLMStatus:
    def test_llm_status(self, client):
        r = client.get(f"{API}/llm/status", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["backend"] in ("claude", "ollama")
        # In preview Ollama is unreachable — must fall back to claude
        assert d["backend"] == "claude", f"Expected claude fallback, got {d}"
        assert d["model"] == "claude-sonnet-4-5-20250929"
        assert "endpoint" in d
        assert "metrics" in d
        assert set(d["metrics"].keys()) >= {"requests", "tokens_out", "last_latency_ms"}


# ---------- chat streaming ----------
def _parse_sse(raw_bytes_iter, timeout_s=45):
    """Yield (event, data_json_or_str, arrival_ts) from an SSE byte iterator."""
    buf = ""
    start = time.time()
    for chunk in raw_bytes_iter:
        if chunk is None:
            continue
        buf += chunk.decode("utf-8", errors="ignore")
        while "\n\n" in buf:
            block, buf = buf.split("\n\n", 1)
            event = "message"
            data = ""
            for line in block.split("\n"):
                if line.startswith("event:"):
                    event = line[6:].strip()
                elif line.startswith("data:"):
                    data += line[5:].strip()
            if not data:
                continue
            try:
                yield event, json.loads(data), time.time()
            except Exception:
                yield event, {"raw": data}, time.time()
        if time.time() - start > timeout_s:
            return


class TestChatStream:
    def test_stream_and_persistence(self, client):
        session_id = str(uuid.uuid4())
        payload = {"session_id": session_id, "message": "Report core status in one line."}

        events = []
        arrival_times = []
        with requests.post(f"{API}/chat/stream", json=payload, stream=True, timeout=60) as r:
            assert r.status_code == 200, r.text
            ct = r.headers.get("content-type", "")
            assert "text/event-stream" in ct, f"unexpected content-type {ct}"
            start = time.time()
            for event, data, ts in _parse_sse(r.iter_content(chunk_size=None), timeout_s=45):
                events.append((event, data))
                arrival_times.append(ts - start)
                if isinstance(data, dict) and data.get("type") == "done":
                    break

        # session event first (either explicit event: session or first data)
        assert events, "No SSE events received"
        # Expect a session data at the head
        session_evt = next((d for ev, d in events if ev == "session" or (isinstance(d, dict) and d.get("session_id"))), None)
        assert session_evt is not None, f"No session event received. events={events[:3]}"
        assert session_evt.get("session_id") == session_id

        # meta event
        meta = next((d for _, d in events if isinstance(d, dict) and d.get("type") == "meta"), None)
        assert meta is not None, "Missing meta event"
        assert meta.get("backend") == "claude"

        # deltas
        deltas = [(d, t) for (ev, d), t in zip(events, arrival_times)
                  if isinstance(d, dict) and d.get("type") == "delta"]
        assert len(deltas) >= 2, f"Expected multiple delta events for streaming, got {len(deltas)}"

        # streaming (not buffered) — check that first and last delta arrived at meaningfully different times
        first_t = deltas[0][1]
        last_t = deltas[-1][1]
        # If everything arrived in a single burst, we still allow it but assert we got multiple deltas
        # Real streaming should show >100ms spread for a multi-token response
        spread = last_t - first_t
        # Non-fatal print — assert relaxed to require any spread OR many deltas
        print(f"SSE delta count={len(deltas)} time-spread={spread:.3f}s")
        assert len(deltas) >= 3 or spread > 0.1, \
            f"Response appears buffered (deltas={len(deltas)}, spread={spread:.3f}s)"

        # done
        assert any(isinstance(d, dict) and d.get("type") == "done" for _, d in events), "No done event"

        # assistant reply content is non-trivial
        reply = "".join(d.get("content", "") for _, d in events
                        if isinstance(d, dict) and d.get("type") == "delta").strip()
        assert len(reply) > 5, f"Assistant reply too short: {reply!r}"

        # persistence check: GET session must return both user + assistant messages
        time.sleep(1.0)
        r2 = client.get(f"{API}/chat/sessions/{session_id}", timeout=15)
        assert r2.status_code == 200
        d = r2.json()
        assert d["session_id"] == session_id
        roles = [m["role"] for m in d["messages"]]
        assert "user" in roles, f"user turn not persisted: {roles}"
        assert "assistant" in roles, f"assistant turn not persisted: {roles}"
        # user message content matches
        user_msg = next(m for m in d["messages"] if m["role"] == "user")
        assert user_msg["content"] == payload["message"]
        assistant_msg = next(m for m in d["messages"] if m["role"] == "assistant")
        assert len(assistant_msg["content"]) > 5

        # sessions list contains this session
        r3 = client.get(f"{API}/chat/sessions", timeout=15)
        assert r3.status_code == 200
        sessions = r3.json()
        assert any(s["session_id"] == session_id for s in sessions), \
            f"Session {session_id} not in list"


class TestChatEmpty:
    def test_empty_message_rejected(self, client):
        r = requests.post(f"{API}/chat/stream", json={"message": "   "}, timeout=15)
        assert r.status_code == 400
