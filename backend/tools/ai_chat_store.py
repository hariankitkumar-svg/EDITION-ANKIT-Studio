"""
EDITION ANKIT — Persistent SQLite Chat History Store for Free AI Assistant.
Stores conversations, messages, file attachments, generated images, and long-chat summaries.
"""
from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from pathlib import Path
from typing import Any

from backend.config import DATA_DIR

AI_DIR = DATA_DIR / "ai_assistant"
AI_UPLOADS_DIR = AI_DIR / "uploads"
AI_GENERATED_DIR = AI_DIR / "generated"
AI_DB_PATH = AI_DIR / "ai_assistant.db"

for _d in (AI_DIR, AI_UPLOADS_DIR, AI_GENERATED_DIR):
    _d.mkdir(parents=True, exist_ok=True)

_lock = threading.Lock()


def _conn() -> sqlite3.Connection:
    c = sqlite3.connect(str(AI_DB_PATH), check_same_thread=False)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA journal_mode=WAL;")
    c.execute("PRAGMA foreign_keys=ON;")
    return c


def init_ai_db() -> None:
    with _lock, _conn() as c:
        c.executescript(
            """
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL DEFAULT 'default',
                title TEXT NOT NULL DEFAULT 'New Conversation',
                title_locked INTEGER NOT NULL DEFAULT 0,
                summary TEXT NOT NULL DEFAULT '',
                created_at REAL NOT NULL,
                updated_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                attachments_json TEXT NOT NULL DEFAULT '[]',
                image_url TEXT NOT NULL DEFAULT '',
                image_prompt TEXT NOT NULL DEFAULT '',
                model_used TEXT NOT NULL DEFAULT '',
                created_at REAL NOT NULL,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS attachments (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL,
                original_name TEXT NOT NULL,
                saved_name TEXT NOT NULL,
                kind TEXT NOT NULL,
                mime_type TEXT NOT NULL DEFAULT '',
                size_bytes INTEGER NOT NULL DEFAULT 0,
                extracted_text TEXT NOT NULL DEFAULT '',
                url TEXT NOT NULL,
                created_at REAL NOT NULL,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_ai_msg_conv ON messages(conversation_id, created_at);
            CREATE INDEX IF NOT EXISTS idx_ai_conv_upd ON conversations(user_id, updated_at DESC);
            """
        )


init_ai_db()


def create_conversation(title: str = "New Conversation", user_id: str = "default") -> dict[str, Any]:
    cid = f"c_{uuid.uuid4().hex[:12]}"
    now = time.time()
    with _lock, _conn() as c:
        c.execute(
            "INSERT INTO conversations(id, user_id, title, title_locked, summary, created_at, updated_at) VALUES(?,?,?,?,?,?,?)",
            (cid, user_id, title[:80], 0, "", now, now),
        )
    return {"id": cid, "user_id": user_id, "title": title[:80], "title_locked": False, "summary": "", "created_at": now, "updated_at": now}


def list_conversations(query: str = "", user_id: str = "default", limit: int = 80) -> list[dict[str, Any]]:
    q = (query or "").strip().lower()
    with _lock, _conn() as c:
        if q:
            like = f"%{q}%"
            rows = c.execute(
                """
                SELECT DISTINCT cv.* FROM conversations cv
                LEFT JOIN messages m ON m.conversation_id = cv.id
                WHERE cv.user_id = ? AND (LOWER(cv.title) LIKE ? OR LOWER(m.content) LIKE ?)
                ORDER BY cv.updated_at DESC LIMIT ?
                """,
                (user_id, like, like, limit),
            ).fetchall()
        else:
            rows = c.execute(
                "SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?",
                (user_id, limit),
            ).fetchall()
    return [dict(r) for r in rows]


def get_conversation(conv_id: str, user_id: str = "default") -> dict[str, Any] | None:
    with _lock, _conn() as c:
        row = c.execute(
            "SELECT * FROM conversations WHERE id = ? AND user_id = ?",
            (conv_id, user_id),
        ).fetchone()
        if not row:
            return None
        msgs = c.execute(
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
            (conv_id,),
        ).fetchall()
    out = dict(row)
    out["messages"] = []
    for m in msgs:
        md = dict(m)
        try:
            md["attachments"] = json.loads(md.pop("attachments_json", "[]") or "[]")
        except Exception:
            md["attachments"] = []
        out["messages"].append(md)
    return out


def rename_conversation(conv_id: str, title: str, *, lock: bool = True, user_id: str = "default") -> bool:
    clean = (title or "").strip()[:80]
    if not clean:
        return False
    with _lock, _conn() as c:
        cur = c.execute(
            "UPDATE conversations SET title = ?, title_locked = ?, updated_at = ? WHERE id = ? AND user_id = ?",
            (clean, 1 if lock else 0, time.time(), conv_id, user_id),
        )
        return cur.rowcount > 0


def delete_conversation(conv_id: str, user_id: str = "default") -> bool:
    with _lock, _conn() as c:
        row = c.execute("SELECT id FROM conversations WHERE id = ? AND user_id = ?", (conv_id, user_id)).fetchone()
        if not row:
            return False
        atts = c.execute("SELECT saved_name FROM attachments WHERE conversation_id = ?", (conv_id,)).fetchall()
        msgs = c.execute("SELECT image_url FROM messages WHERE conversation_id = ? AND image_url != ''", (conv_id,)).fetchall()
        c.execute("DELETE FROM conversations WHERE id = ? AND user_id = ?", (conv_id, user_id))

    # Clean up files safely
    for a in atts:
        p = AI_UPLOADS_DIR / Path(a["saved_name"]).name
        if p.is_file():
            try:
                p.unlink()
            except Exception:
                pass
    for m in msgs:
        fname = Path(str(m["image_url"]).split("?")[0]).name
        p = AI_GENERATED_DIR / fname
        if p.is_file():
            try:
                p.unlink()
            except Exception:
                pass
    return True


def add_message(
    conv_id: str,
    role: str,
    content: str,
    *,
    attachments: list[dict[str, Any]] | None = None,
    image_url: str = "",
    image_prompt: str = "",
    model_used: str = "",
) -> dict[str, Any]:
    mid = f"msg_{uuid.uuid4().hex[:12]}"
    now = time.time()
    atts_json = json.dumps(attachments or [])
    with _lock, _conn() as c:
        c.execute(
            """
            INSERT INTO messages(id, conversation_id, role, content, attachments_json, image_url, image_prompt, model_used, created_at)
            VALUES(?,?,?,?,?,?,?,?,?)
            """,
            (mid, conv_id, role, content, atts_json, image_url, image_prompt, model_used, now),
        )
        c.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conv_id))
    return {
        "id": mid,
        "conversation_id": conv_id,
        "role": role,
        "content": content,
        "attachments": attachments or [],
        "image_url": image_url,
        "image_prompt": image_prompt,
        "model_used": model_used,
        "created_at": now,
    }


def truncate_messages_from(conv_id: str, message_id: str) -> bool:
    """Deletes the specified message and all newer messages in a conversation (for Edit / Regenerate)."""
    with _lock, _conn() as c:
        row = c.execute(
            "SELECT created_at FROM messages WHERE id = ? AND conversation_id = ?",
            (message_id, conv_id),
        ).fetchone()
        if not row:
            return False
        c.execute(
            "DELETE FROM messages WHERE conversation_id = ? AND created_at >= ?",
            (conv_id, row["created_at"]),
        )
        c.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (time.time(), conv_id))
        return True


def save_attachment_record(
    conv_id: str,
    original_name: str,
    saved_name: str,
    kind: str,
    mime_type: str,
    size_bytes: int,
    extracted_text: str,
    url: str,
) -> dict[str, Any]:
    aid = f"att_{uuid.uuid4().hex[:10]}"
    now = time.time()
    with _lock, _conn() as c:
        c.execute(
            """
            INSERT INTO attachments(id, conversation_id, original_name, saved_name, kind, mime_type, size_bytes, extracted_text, url, created_at)
            VALUES(?,?,?,?,?,?,?,?,?,?)
            """,
            (aid, conv_id, original_name, saved_name, kind, mime_type, size_bytes, extracted_text[:45000], url, now),
        )
    return {
        "id": aid,
        "conversation_id": conv_id,
        "original_name": original_name,
        "saved_name": saved_name,
        "kind": kind,
        "mime_type": mime_type,
        "size_bytes": size_bytes,
        "has_text": bool(extracted_text.strip()),
        "preview_chars": len(extracted_text),
        "url": url,
    }


def get_attachments_by_ids(att_ids: list[str]) -> list[dict[str, Any]]:
    if not att_ids:
        return []
    placeholders = ",".join("?" for _ in att_ids)
    with _lock, _conn() as c:
        rows = c.execute(f"SELECT * FROM attachments WHERE id IN ({placeholders})", att_ids).fetchall()
    return [dict(r) for r in rows]


def update_summary(conv_id: str, summary: str) -> None:
    with _lock, _conn() as c:
        c.execute("UPDATE conversations SET summary = ? WHERE id = ?", (summary[:4000], conv_id))


def derive_smart_title(first_message: str, attachments: list[dict[str, Any]] | None = None) -> str:
    """Fast deterministic fallback title generator when LLM title generation is unavailable."""
    raw = (first_message or "").strip()
    if not raw and attachments:
        name = Path(attachments[0].get("original_name", "File")).stem
        kind = attachments[0].get("kind", "file").upper()
        return f"{kind} Analysis: {name}"[:52]
    low = raw.lower()
    if any(k in low for k in ("generate image", "create image", "draw ", "make a poster", "wallpaper")):
        return f"Image: {raw[:38].strip()}"
    words = [w.strip(".,?!:;\"'()[]{}") for w in raw.split()]
    words = [w for w in words if w]
    stop = {"hi", "hello", "hey", "please", "pls", "can", "you", "help", "me", "explain", "tell", "what", "is", "how", "to", "mujhe", "batao", "karo", "yaar"}
    core = [w for w in words if w.lower() not in stop]
    pick = (core if len(core) >= 2 else words)[:5]
    title = " ".join(pick).strip()
    if not title:
        return "General Chat"
    return (title[0].upper() + title[1:])[:52]
