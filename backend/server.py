from fastapi import FastAPI, APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os, json, uuid, time, logging, asyncio, socket, platform
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone
import psutil

from sorae import stream_sorae, resolve_backend, SORAE_SYSTEM_PROMPT

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="Sorae OS")
api_router = APIRouter(prefix="/api")

BOOT_TS = time.time()
SESSION_METRICS = {"requests": 0, "tokens_out": 0, "last_latency_ms": 0.0}


# ---------- Models ----------
class ChatCreate(BaseModel):
    session_id: Optional[str] = None
    message: str


class GuardianState(BaseModel):
    id: str
    name: str
    role: str
    status: str  # "online" | "standby" | "alert"
    integrity: float  # 0..1
    note: str


class LogEntry(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    ts: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    level: str = "info"
    source: str = "core"
    message: str


# ---------- Static system state ----------
def guardians() -> List[dict]:
    return [
        GuardianState(
            id="g1",
            name="Guardian 1",
            role="Prevention",
            status="online",
            integrity=0.98,
            note="Hyper-monitoring active. No integrity deltas in last 300s.",
        ).model_dump(),
        GuardianState(
            id="g2",
            name="Guardian 2",
            role="Adaption",
            status="standby",
            integrity=0.94,
            note="Scaling routines idle. Awaiting operator directive.",
        ).model_dump(),
        GuardianState(
            id="mg",
            name="Memory Graph",
            role="Sandbox",
            status="online",
            integrity=0.99,
            note="Sandboxed graph nominal. Write locks respected.",
        ).model_dump(),
    ]


# ---------- Endpoints ----------
@api_router.get("/")
async def root():
    return {"name": "Sorae OS", "phase": "Theta-7 Standby", "ok": True}


@api_router.get("/system/status")
async def system_status():
    backend = await resolve_backend()
    return {
        "phase": "Theta-7 Standby",
        "core_state": "online",
        "init_cycle": int(time.time() - BOOT_TS),
        "data_integrity": 0.994,
        "host": {
            "hostname": socket.gethostname(),
            "platform": f"{platform.system()} {platform.release()}",
            "python": platform.python_version(),
        },
        "llm": backend,
        "guardians": guardians(),
        "session_metrics": SESSION_METRICS,
    }


@api_router.get("/system/metrics")
async def system_metrics():
    vm = psutil.virtual_memory()
    net = psutil.net_io_counters()
    try:
        load1, load5, load15 = os.getloadavg()
    except (OSError, AttributeError):
        load1 = load5 = load15 = 0.0
    return {
        "ts": datetime.now(timezone.utc).isoformat(),
        "cpu_percent": psutil.cpu_percent(interval=None),
        "cpu_count": psutil.cpu_count(),
        "ram": {
            "total": vm.total,
            "used": vm.used,
            "percent": vm.percent,
        },
        "uptime_seconds": int(time.time() - psutil.boot_time()),
        "load_avg": [load1, load5, load15],
        "network": {
            "bytes_sent": net.bytes_sent,
            "bytes_recv": net.bytes_recv,
        },
    }


@api_router.get("/system/memory-graph")
async def memory_graph():
    # deterministic pseudo-graph representing sandboxed memory nodes
    nodes = [
        {"id": "core", "label": "Core", "group": "core", "integrity": 0.99},
        {"id": "g1", "label": "Guardian 1", "group": "guardian", "integrity": 0.98},
        {"id": "g2", "label": "Guardian 2", "group": "guardian", "integrity": 0.94},
        {"id": "mem-ops", "label": "Ops Ledger", "group": "memory", "integrity": 0.97},
        {"id": "mem-facts", "label": "Facts", "group": "memory", "integrity": 0.96},
        {"id": "mem-plans", "label": "Plans", "group": "memory", "integrity": 0.92},
        {"id": "mem-audit", "label": "Audit", "group": "memory", "integrity": 0.99},
        {"id": "sandbox", "label": "Sandbox", "group": "sandbox", "integrity": 0.90},
    ]
    edges = [
        {"from": "core", "to": "g1"},
        {"from": "core", "to": "g2"},
        {"from": "core", "to": "mem-ops"},
        {"from": "core", "to": "mem-facts"},
        {"from": "core", "to": "mem-plans"},
        {"from": "core", "to": "mem-audit"},
        {"from": "g1", "to": "mem-audit"},
        {"from": "g2", "to": "sandbox"},
        {"from": "mem-plans", "to": "sandbox"},
    ]
    return {"nodes": nodes, "edges": edges}


@api_router.get("/system/logs")
async def get_logs(limit: int = 50):
    docs = await db.sorae_logs.find({}, {"_id": 0}).sort("ts", -1).to_list(limit)
    return list(reversed(docs))


@api_router.post("/system/logs")
async def add_log(entry: LogEntry):
    await db.sorae_logs.insert_one(entry.model_dump())
    return {"ok": True, "id": entry.id}


@api_router.get("/llm/status")
async def llm_status():
    backend = await resolve_backend()
    return {**backend, "metrics": SESSION_METRICS}


# ----- Chat -----
@api_router.get("/chat/sessions/{session_id}")
async def get_session(session_id: str):
    docs = await db.sorae_chat.find({"session_id": session_id}, {"_id": 0}).sort("ts", 1).to_list(500)
    return {"session_id": session_id, "messages": docs}


@api_router.get("/chat/sessions")
async def list_sessions():
    pipeline = [
        {"$sort": {"ts": -1}},
        {"$group": {"_id": "$session_id", "last": {"$first": "$ts"}, "count": {"$sum": 1}}},
        {"$sort": {"last": -1}},
        {"$limit": 25},
    ]
    docs = await db.sorae_chat.aggregate(pipeline).to_list(25)
    return [{"session_id": d["_id"], "last": d["last"], "count": d["count"]} for d in docs]


async def _log(source: str, level: str, message: str):
    entry = LogEntry(source=source, level=level, message=message)
    await db.sorae_logs.insert_one(entry.model_dump())


@api_router.post("/chat/stream")
async def chat_stream(payload: ChatCreate):
    session_id = payload.session_id or str(uuid.uuid4())
    user_text = payload.message.strip()
    if not user_text:
        raise HTTPException(400, "empty message")

    # persist user turn
    now = datetime.now(timezone.utc).isoformat()
    await db.sorae_chat.insert_one({
        "id": str(uuid.uuid4()),
        "session_id": session_id,
        "role": "user",
        "content": user_text,
        "ts": now,
    })
    await _log("chat", "info", f"user@{session_id[:6]}: {user_text[:120]}")

    # gather short history (last 20 messages)
    history_docs = await db.sorae_chat.find(
        {"session_id": session_id},
        {"_id": 0, "role": 1, "content": 1, "ts": 1},
    ).sort("ts", 1).to_list(40)
    history = [{"role": d["role"], "content": d["content"]} for d in history_docs[:-1]]  # exclude just-added user

    async def event_gen():
        started = time.perf_counter()
        buffer = []
        SESSION_METRICS["requests"] += 1
        yield f"event: session\ndata: {json.dumps({'session_id': session_id})}\n\n"
        try:
            async for ev in stream_sorae(history, user_text, session_id):
                if ev["type"] == "delta":
                    buffer.append(ev["content"])
                    SESSION_METRICS["tokens_out"] += 1
                yield f"data: {json.dumps(ev)}\n\n"
            SESSION_METRICS["last_latency_ms"] = round((time.perf_counter() - started) * 1000, 1)
        finally:
            reply = "".join(buffer).strip()
            if reply:
                await db.sorae_chat.insert_one({
                    "id": str(uuid.uuid4()),
                    "session_id": session_id,
                    "role": "assistant",
                    "content": reply,
                    "ts": datetime.now(timezone.utc).isoformat(),
                })
                await _log("chat", "info", f"sorae@{session_id[:6]}: {reply[:120]}")

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )


# ---------- Background: periodic heartbeat logs ----------
_bg_task: Optional[asyncio.Task] = None


async def _heartbeat_loop():
    while True:
        try:
            cpu = psutil.cpu_percent(interval=None)
            vm = psutil.virtual_memory().percent
            await _log("core", "info", f"heartbeat cpu={cpu:.1f}% ram={vm:.1f}%")
        except Exception as e:
            logging.exception("heartbeat error: %s", e)
        await asyncio.sleep(15)


@app.on_event("startup")
async def _startup():
    global _bg_task
    await _log("core", "info", "Sorae OS bootstrap complete. Theta-7 Standby.")
    _bg_task = asyncio.create_task(_heartbeat_loop())


@app.on_event("shutdown")
async def shutdown_db_client():
    if _bg_task:
        _bg_task.cancel()
    client.close()


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("sorae")
