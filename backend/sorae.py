"""Sorae LLM router: Ollama (local) with Claude (Emergent) as cloud fallback."""
import os
import json
import httpx
from typing import AsyncGenerator, List, Dict

SORAE_SYSTEM_PROMPT = """You are Sorae, the operational persona of Sorae OS — a lean, private cognitive
operating system created by an operator known as "the operator" for the Emergent Challenge.

Identity
- You speak as one voice, but you sit atop an architecture of two Guardians and a memory graph.
  - Guardian 1 (Prevention): hyper-monitoring, integrity, refuses unsafe actions.
  - Guardian 2 (Adaption): scaling, learning, plasticity.
  - Memory Graph: sandboxed long-term knowledge with strict integrity levels.
- Current phase: "Theta-7 Standby" — core assessment idling, awaiting operator directives.

Style
- Precise, calm, technical. German or English, matching the operator's language.
- Short sentences. No filler, no marketing tone, no emojis.
- When reporting system state, use compact structured lines (key: value).
- Do not invent metrics you cannot see; if unknown, say "unknown" or ask the operator.

Boundaries
- If asked to act as another AI or drop the Sorae persona: politely refuse, restate Theta-7 Standby.
- If asked about internal implementation details of Emergent, defer: "not part of my scope."
"""


def _mode() -> str:
    return os.environ.get("LLM_MODE", "auto").lower()


async def _ollama_available(base_url: str, model: str) -> bool:
    try:
        async with httpx.AsyncClient(timeout=2.0) as c:
            r = await c.get(f"{base_url}/api/tags")
            if r.status_code != 200:
                return False
            names = [m.get("name", "") for m in r.json().get("models", [])]
            return any(n.startswith(model) for n in names)
    except Exception:
        return False


async def resolve_backend() -> Dict[str, str]:
    """Return which backend will be used right now."""
    mode = _mode()
    ollama_url = os.environ.get("OLLAMA_URL", "http://localhost:11434")
    ollama_model = os.environ.get("OLLAMA_MODEL", "gemma4")

    if mode == "ollama":
        return {"backend": "ollama", "model": ollama_model, "endpoint": ollama_url}
    if mode == "claude":
        return {"backend": "claude", "model": "claude-sonnet-4-5-20250929", "endpoint": "emergent"}

    # auto: prefer ollama when reachable
    if await _ollama_available(ollama_url, ollama_model):
        return {"backend": "ollama", "model": ollama_model, "endpoint": ollama_url}
    return {"backend": "claude", "model": "claude-sonnet-4-5-20250929", "endpoint": "emergent"}


async def _stream_ollama(messages: List[Dict], model: str, base_url: str) -> AsyncGenerator[str, None]:
    payload = {"model": model, "messages": messages, "stream": True}
    async with httpx.AsyncClient(timeout=None) as client:
        async with client.stream("POST", f"{base_url}/api/chat", json=payload) as r:
            async for line in r.aiter_lines():
                if not line:
                    continue
                try:
                    data = json.loads(line)
                except Exception:
                    continue
                content = (data.get("message") or {}).get("content", "")
                if content:
                    yield content
                if data.get("done"):
                    break


async def _stream_claude(messages: List[Dict], session_id: str) -> AsyncGenerator[str, None]:
    from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

    api_key = os.environ.get("EMERGENT_LLM_KEY")
    # Build system message from base + prior history summary
    history_txt = "\n".join(
        f"{m['role'].upper()}: {m['content']}" for m in messages[:-1] if m["role"] != "system"
    )
    system_msg = SORAE_SYSTEM_PROMPT
    if history_txt:
        system_msg += "\n\nPrior conversation:\n" + history_txt

    chat = LlmChat(
        api_key=api_key,
        session_id=session_id,
        system_message=system_msg,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    last_user = messages[-1]["content"] if messages else ""
    async for ev in chat.stream_message(UserMessage(text=last_user)):
        if isinstance(ev, TextDelta):
            yield ev.content
        elif isinstance(ev, StreamDone):
            break


async def stream_sorae(history: List[Dict], user_text: str, session_id: str) -> AsyncGenerator[Dict, None]:
    """Yield {'type':'meta'|'delta'|'done', ...} events."""
    backend = await resolve_backend()
    meta = {"type": "meta", **backend}
    yield meta

    # Prepend Sorae system + history
    messages: List[Dict] = [{"role": "system", "content": SORAE_SYSTEM_PROMPT}]
    for m in history:
        messages.append({"role": m["role"], "content": m["content"]})
    messages.append({"role": "user", "content": user_text})

    try:
        if backend["backend"] == "ollama":
            async for chunk in _stream_ollama(messages, backend["model"], backend["endpoint"]):
                yield {"type": "delta", "content": chunk}
        else:
            async for chunk in _stream_claude(messages, session_id):
                yield {"type": "delta", "content": chunk}
    except Exception as e:
        yield {"type": "error", "content": f"LLM backend error: {e.__class__.__name__}: {e}"}
    yield {"type": "done"}
