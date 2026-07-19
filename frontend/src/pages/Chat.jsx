import { useEffect, useRef, useState } from "react";
import { Send, Loader2, Sparkles } from "lucide-react";
import { streamChat, fetchJSON } from "@/lib/api";
import { toast } from "sonner";

function useSessionId() {
  const [id] = useState(() => {
    const k = "sorae.session";
    let v = localStorage.getItem(k);
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem(k, v);
    }
    return v;
  });
  return id;
}

export default function Chat() {
  const sessionId = useSessionId();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [backend, setBackend] = useState(null);
  const boxRef = useRef(null);

  useEffect(() => {
    // Load history + backend info
    fetchJSON(`/chat/sessions/${sessionId}`)
      .then((d) => setMessages(d.messages ?? []))
      .catch(() => {});
    fetchJSON("/llm/status").then(setBackend).catch(() => {});
  }, [sessionId]);

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [messages, streaming]);

  const send = async () => {
    const text = draft.trim();
    if (!text || streaming) return;
    setDraft("");
    setMessages((m) => [...m, { role: "user", content: text, ts: new Date().toISOString() }]);
    setMessages((m) => [...m, { role: "assistant", content: "", ts: new Date().toISOString(), _streaming: true }]);
    setStreaming(true);
    try {
      await streamChat({ session_id: sessionId, message: text }, (event, data) => {
        if (data?.type === "meta") {
          setBackend(data);
        } else if (data?.type === "delta") {
          setMessages((m) => {
            if (!m.length) return m;
            const last = m[m.length - 1];
            if (!last._streaming) return m;
            return [
              ...m.slice(0, -1),
              { ...last, content: last.content + (data.content ?? "") },
            ];
          });
        } else if (data?.type === "error") {
          toast.error(data.content || "LLM error");
        } else if (data?.type === "done") {
          setMessages((m) => {
            if (!m.length) return m;
            const last = m[m.length - 1];
            return [...m.slice(0, -1), { ...last, _streaming: false }];
          });
        }
      });
    } catch (e) {
      toast.error("Stream failed. Sorae is offline.");
    } finally {
      setStreaming(false);
      setMessages((m) => {
        if (!m.length) return m;
        const last = m[m.length - 1];
        if (!last._streaming) return m;
        return [...m.slice(0, -1), { ...last, _streaming: false }];
      });
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">Direct Line</div>
          <h1 className="mt-2 text-3xl font-medium tracking-tight text-white">Sorae</h1>
        </div>
        {backend && (
          <div
            data-testid="chat-backend-pill"
            className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-mono text-white/60"
          >
            {backend.backend} · {backend.model}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-white/5 bg-white/[0.02] flex flex-col h-[calc(100vh-14rem)] min-h-[520px]">
        <div ref={boxRef} className="terminal-scroll flex-1 overflow-y-auto p-6 space-y-5">
          {messages.length === 0 && (
            <div className="flex h-full items-center justify-center text-center">
              <div className="max-w-md">
                <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full border border-violet-500/25 bg-violet-500/10">
                  <Sparkles className="h-4 w-4 text-violet-300" />
                </div>
                <p className="text-white/70">Sorae is on Theta-7 Standby.</p>
                <p className="mt-1 text-xs text-white/40">
                  Ask about system state, Guardians, memory graph — or issue a directive.
                </p>
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <MessageBubble key={i} role={m.role} content={m.content} streaming={m._streaming} />
          ))}
        </div>

        <div className="border-t border-white/5 p-4">
          <div className="flex items-end gap-3 rounded-xl border border-white/10 bg-black/30 p-3">
            <textarea
              data-testid="chat-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
              }}
              placeholder="Address Sorae…"
              rows={1}
              className="flex-1 resize-none bg-transparent text-sm text-white placeholder-white/30 outline-none max-h-40"
            />
            <button
              data-testid="chat-send-btn"
              onClick={send}
              disabled={!draft.trim() || streaming}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-violet-600 px-4 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </button>
          </div>
          <div className="mt-2 text-[10px] font-mono text-white/30">
            Enter to send · Shift+Enter for newline · session {sessionId.slice(0, 8)}
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ role, content, streaming }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`} data-testid={`msg-${role}`}>
      <div
        className={
          isUser
            ? "max-w-[80%] rounded-2xl rounded-tr-sm bg-white/[0.06] border border-white/10 px-4 py-3 text-sm text-white"
            : "max-w-[85%] rounded-2xl rounded-tl-sm bg-violet-500/[0.08] border border-violet-500/20 px-4 py-3 text-sm text-white/90"
        }
      >
        {!isUser && (
          <div className="mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-violet-300/80 font-mono">
            <span className="h-1 w-1 rounded-full bg-violet-400 pulse-dot" /> sorae
          </div>
        )}
        <div className="whitespace-pre-wrap leading-relaxed">
          {content}
          {streaming && <span className="ml-0.5 inline-block h-3 w-1.5 bg-violet-300/70 align-middle" />}
        </div>
      </div>
    </div>
  );
}
