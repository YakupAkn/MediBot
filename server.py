#!/usr/bin/env python3
"""
MediBot sunucusu
Telegram botu <-> ESP32 cihazlar koprusu. SQLite veritabani bu bilgisayarda tutulur.

Calistirma:  python server.py        (config.json gerekir, config.example.json'a bak)
"""
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import socket
import sqlite3
import threading
import time
from collections import deque
from types import SimpleNamespace
from typing import Optional

import requests
import uvicorn
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import BaseModel

from ilac import Meds, mask, medinfo

log = logging.getLogger("medibot")

CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"   # karisan harfler (0,O,1,I,L) yok
CODE_RE = re.compile(r"^([A-Z0-9]{3})-?([A-Z0-9]{3})$")
DEVICE_ID_RE = re.compile(r"^[A-Za-z0-9:_-]{6,32}$")
FAIL_LIMIT = 5
LOCK_SECONDS = 600
INVITE_SECONDS = 24 * 3600

KB = {
    "alarm": [[{"text": "✅ Aldım", "callback_data": "/aldim"},
               {"text": "⏰ 10 dk ertele", "callback_data": "/ertele"}]],
    "ayar": [[{"text": "📶 WiFi ağı", "callback_data": "/wifi"}],
             [{"text": "🎚 Eşik ayarı", "callback_data": "/esik"}],
             [{"text": "🐞 Debug aç/kapat", "callback_data": "/debugtoggle"}]],
}

COMMANDS = [
    ("aldim", "İlacı aldım olarak işaretle"), ("ertele", "Alarmı 10 dk ertele"),
    ("durum", "Durum özeti"), ("bugun", "Bugünün alarmları"), ("liste", "Alarm listesi"),
    ("ekle", "Alarm ekle (adım adım)"), ("sil", "Alarm sil, örn. /sil 2"),
    ("saat", "Tüm alarmları ayarla"), ("ayarlar", "WiFi, eşik, debug"),
    ("esik", "LDR eşik ayarı (90 sn)"), ("rapor", "Son 7 gün uyum raporu"),
    ("baglan", "Cihazı bağla: /baglan XXX-XXX"), ("davet", "Yakının için davet kodu"),
    ("izle", "Davet kodu ile bildirim al"), ("ayril", "Cihaz bağlantısını kaldır"),
    ("ilaclar", "İlaçlar ve stok"), ("stok", "Stok güncelle: /stok 1 30"),
    ("ilacsil", "İlaç sil: /ilacsil 1"),
    ("iptal", "Açık işlemi iptal et"), ("help", "Yardım"),
]

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  chat_id INTEGER PRIMARY KEY, ad TEXT, rol TEXT NOT NULL DEFAULT 'kullanici',
  olusturma INTEGER NOT NULL, engelli INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS devices(
  device_id TEXT PRIMARY KEY, anahtar_hash TEXT NOT NULL, sahip_chat_id INTEGER,
  eslestirme_kodu TEXT, son_gorulme INTEGER NOT NULL DEFAULT 0, surum TEXT,
  olusturma INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS ux_sahip ON devices(sahip_chat_id)
  WHERE sahip_chat_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS viewers(
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  chat_id INTEGER NOT NULL, PRIMARY KEY(device_id, chat_id));
CREATE TABLE IF NOT EXISTS invites(
  kod TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  bitis INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS queue(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  chat_id INTEGER NOT NULL, komut TEXT NOT NULL, zaman INTEGER NOT NULL,
  tamam INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS ix_queue ON queue(device_id, tamam, id);
CREATE TABLE IF NOT EXISTS events(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  tur TEXT NOT NULL, etiket TEXT, zaman INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ix_events ON events(device_id, zaman);
"""


# ----------------------------------------------------------------- yardimcilar
START_TS = time.time()
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Paneldaki canlı akış için son olaylar (bellekte, sunucu kapanınca sıfırlanır)
ACTIVITY = deque(maxlen=200)
ACTIVITY_LOCK = threading.Lock()
TG_STATE = {"ok": None, "last_ok": 0, "error": ""}


# Terminal logu: paneldeki canlı akışın renkli kopyası
if os.name == "nt":
    os.system("")   # Windows terminalinde ANSI renklerini aç
LOG_STYLE = {   # tur: (etiket, RGB) -> dashboard.html renkleri
    "telegram": ("TELEGRAM", "143;180;255"),
    "device": ("CİHAZ", "63;240;196"),
    "event": ("OLAY", "63;240;196"),
    "register": ("KAYIT", "255;181;107"),
    "taken": ("TELEFON", "147;168;176"),
    "error": ("HATA", "255;107;122"),
}


def console_log(kind, text, who, device):
    """Log basılamasa bile sunucu akışı bozulmaz."""
    try:
        def clean(v, n):   # satır sonu ve kontrol karakterlerini temizle
            return "".join(c for c in " ".join(str(v).split()) if c.isprintable())[:n]
        label, rgb = LOG_STYLE.get(kind, (clean(kind, 16).upper(), "147;168;176"))
        who, device = clean(who, 60), clean(device, 40)
        line = (f"\033[38;2;111;133;141m{time.strftime('%H:%M:%S')}\033[0m  "
                f"\033[1;38;2;{rgb}m{label:<8}\033[0m  "
                + (f"\033[1m{who}:\033[0m " if who else "")
                + clean(text, 240)
                + (f"  \033[38;2;111;133;141m{device}\033[0m" if device else ""))
        print(line, flush=True)
    except Exception:
        pass


def activity(kind, text, who="", device="", level="info"):
    """Panele kısa bir olay ekle. Gizli bilgi / anahtar yazılmaz."""
    with ACTIVITY_LOCK:
        ACTIVITY.append({
            "ts": int(time.time()),
            "kind": str(kind)[:16],
            "text": str(text)[:240],
            "who": str(who)[:60],
            "device": str(device)[:40],
            "level": str(level)[:10],
        })
    console_log(str(kind), text, who, device)



def sha(s: str) -> str:
    return hashlib.sha256(s.encode()).hexdigest()


def norm_code(s: str) -> Optional[str]:
    m = CODE_RE.match((s or "").strip().upper())
    return f"{m.group(1)}-{m.group(2)}" if m else None


def load_cfg(path: Optional[str] = None) -> dict:
    path = path or os.environ.get("MEDIBOT_CONFIG", "config.json")
    with open(path, encoding="utf-8") as f:
        cfg = json.load(f)
    for k in ("bot_token", "admin_id", "reg_key"):
        if not cfg.get(k):
            raise SystemExit(f"config.json içinde '{k}' eksik")
    cfg.setdefault("db_path", "medibot.db")
    cfg.setdefault("port", 8000)
    cfg.setdefault("offline_after_s", 45)
    cfg.setdefault("command_ttl_s", 120)
    return cfg


# ------------------------------------------------------------------ veritabani
class DB:
    def __init__(self, path: str):
        self.lock = threading.RLock()
        self.c = sqlite3.connect(path, check_same_thread=False)
        self.c.row_factory = sqlite3.Row
        self.c.execute("PRAGMA journal_mode=WAL")
        self.c.execute("PRAGMA foreign_keys=ON")
        self.c.executescript(SCHEMA)
        self.c.commit()

    def q(self, sql, args=()):
        with self.lock:
            cur = self.c.execute(sql, args)
            self.c.commit()
            return cur

    def one(self, sql, args=()):
        with self.lock:
            return self.c.execute(sql, args).fetchone()

    def all(self, sql, args=()):
        with self.lock:
            return self.c.execute(sql, args).fetchall()

    def touch_user(self, chat_id, name, rol):
        now = int(time.time())
        self.q("INSERT OR IGNORE INTO users(chat_id, ad, rol, olusturma) VALUES(?,?,?,?)",
               (chat_id, name, rol, now))
        self.q("UPDATE users SET ad=? WHERE chat_id=?", (name, chat_id))

    def blocked(self, chat_id) -> bool:
        r = self.one("SELECT engelli FROM users WHERE chat_id=?", (chat_id,))
        return bool(r and r["engelli"])

    def device_of_owner(self, chat_id):
        return self.one("SELECT * FROM devices WHERE sahip_chat_id=?", (chat_id,))

    def device_of_viewer(self, chat_id):
        return self.one("SELECT d.* FROM devices d JOIN viewers v ON v.device_id=d.device_id "
                        "WHERE v.chat_id=? LIMIT 1", (chat_id,))

    def viewers(self, device_id):
        return self.all("SELECT v.chat_id, COALESCE(u.ad,'') AS ad FROM viewers v "
                        "LEFT JOIN users u ON u.chat_id=v.chat_id WHERE v.device_id=? "
                        "ORDER BY v.chat_id", (device_id,))

    def code_in_use(self, code) -> bool:
        return bool(self.one("SELECT 1 FROM devices WHERE eslestirme_kodu=?", (code,)) or
                    self.one("SELECT 1 FROM invites WHERE kod=?", (code,)))

    def new_code(self) -> str:
        while True:
            a = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
            code = a[:3] + "-" + a[3:]
            if not self.code_in_use(code):
                return code


# -------------------------------------------------------------------- telegram
class Telegram:
    def __init__(self, token: str):
        self.base = f"https://api.telegram.org/bot{token}"
        self.s = requests.Session()

    def _call(self, method, http_timeout=35, **params):
        r = self.s.post(f"{self.base}/{method}", json=params, timeout=http_timeout)
        return r.json()

    def send(self, chat_id, text, kb=None):
        p = {"chat_id": chat_id, "text": text[:4000]}
        if kb:
            p["reply_markup"] = {"inline_keyboard": kb}
        d = self._call("sendMessage", **p)
        return d["result"]["message_id"] if d.get("ok") else None

    def edit(self, chat_id, message_id, text):
        d = self._call("editMessageText", chat_id=chat_id, message_id=message_id, text=text[:4000])
        return bool(d.get("ok"))

    def answer_cb(self, query_id):
        try:
            self._call("answerCallbackQuery", callback_query_id=query_id)
        except Exception:
            log.exception("answerCallbackQuery")

    def updates(self, offset, timeout=25):
        d = self._call("getUpdates", http_timeout=timeout + 10, offset=offset, timeout=timeout,
                       allowed_updates=["message", "callback_query"])
        return d.get("result", []) if d.get("ok") else []

    def set_commands(self, commands):
        self._call("setMyCommands",
                   commands=[{"command": c, "description": d} for c, d in commands])


# ------------------------------------------------------------------------- bot
class Bot:
    def __init__(self, cfg, db, tg):
        self.cfg, self.db, self.tg = cfg, db, tg
        self.admin = int(cfg["admin_id"])
        self.fails = {}   # chat_id -> (hata sayisi, kilit bitisi)
        self.meds = Meds(self)

    # -- yardimcilar
    def say(self, chat, text, kb=None):
        try:
            return self.tg.send(chat, text, KB.get(kb) if kb else None)
        except Exception:
            log.exception("mesaj gönderilemedi")
            return None

    def is_admin(self, chat):
        return chat == self.admin

    def locked(self, chat):
        f = self.fails.get(chat)
        return bool(f and f[1] > time.time())

    def fail(self, chat) -> bool:
        n, _ = self.fails.get(chat, (0, 0))
        n += 1
        if n >= FAIL_LIMIT:
            self.fails[chat] = (0, time.time() + LOCK_SECONDS)
            return True
        self.fails[chat] = (n, 0)
        return False

    def device_for(self, chat):
        return self.db.device_of_owner(chat) or self.db.device_of_viewer(chat)

    # -- telegram'dan gelen guncelleme
    def handle_update(self, upd):
        cb = upd.get("callback_query")
        if cb:
            msg = cb.get("message") or {}
            chat = msg.get("chat") or {}
            if chat.get("type") != "private":
                return
            self.tg.answer_cb(cb["id"])
            name = (cb.get("from") or {}).get("first_name", "")
            activity("telegram", mask(cb.get("data") or ""), who=name)
            self.handle_text(chat["id"], name, cb.get("data") or "")
            return
        m = upd.get("message")
        if not m or (m.get("chat") or {}).get("type") != "private" or not m.get("text"):
            return
        name = (m.get("from") or {}).get("first_name", "")
        activity("telegram", mask(m["text"]), who=name)
        self.handle_text(m["chat"]["id"], name, m["text"])

    def handle_text(self, chat, name, text):
        self.db.touch_user(chat, name, "admin" if self.is_admin(chat) else "kullanici")
        if self.db.blocked(chat) and not self.is_admin(chat):
            return
        text = (text or "").strip()[:200]
        if not text:
            return
        if self.meds.handle(chat, text):
            return
        cmd, _, arg = text.partition(" ")
        cmd = cmd.split("@")[0].lower() if cmd.startswith("/") else ""
        arg = arg.strip()
        handlers = {
            "/baglan": self.c_baglan, "/ayril": self.c_ayril, "/davet": self.c_davet,
            "/izle": self.c_izle, "/yakinlar": self.c_yakinlar,
            "/yakin_cikar": self.c_yakin_cikar, "/rapor": self.c_rapor,
            "/admin": self.c_admin, "/engelle": self.c_engelle,
            "/engeli_kaldir": self.c_engeli_kaldir, "/sil_cihaz": self.c_sil_cihaz,
            "/duyuru": self.c_duyuru,
        }
        if cmd in handlers:
            return handlers[cmd](chat, arg)
        if cmd == "/start" and not self.db.device_of_owner(chat):
            return self.c_start(chat)
        self.forward(chat, text)

    # -- cihaza iletilen komutlar
    def forward(self, chat, text):
        dev = self.db.device_of_owner(chat)
        if not dev:
            if self.db.device_of_viewer(chat):
                self.say(chat, "👀 Bu cihazı sadece izliyorsun. Komutları cihaz sahibi verebilir.")
            else:
                self.say(chat, "Önce cihazını bağla: /baglan XXX-XXX\nKod cihazın ekranında yazar.")
            return
        pending = self.db.one("SELECT COUNT(*) n FROM queue WHERE device_id=? AND tamam=0",
                              (dev["device_id"],))["n"]
        if pending >= 20:
            self.say(chat, "⏳ Cihaza çok fazla bekleyen komut var, biraz bekle.")
            return
        self.db.q("INSERT INTO queue(device_id, chat_id, komut, zaman) VALUES(?,?,?,?)",
                  (dev["device_id"], chat, text, int(time.time())))
        if time.time() - dev["son_gorulme"] > self.cfg["offline_after_s"]:
            self.say(chat, "⚠️ Cihaz şu an çevrimdışı görünüyor. Komut "
                           f"{self.cfg['command_ttl_s']} sn içinde iletilemezse silinir.")

    # -- sunucu komutlari
    def c_start(self, chat):
        self.say(chat, "🤖 MediBot\nCihazını bağlamak için ekranındaki kodu yaz:\n/baglan XXX-XXX\n\n"
                       "Bakım veren biriysen cihaz sahibinden davet kodu al ve /izle XXX-XXX yaz.")

    def c_baglan(self, chat, arg):
        if self.locked(chat):
            return self.say(chat, "⏳ Çok fazla hatalı deneme. 10 dk sonra tekrar dene.")
        if self.db.device_of_owner(chat):
            return self.say(chat, "Zaten bir cihazın bağlı. Önce /ayril yaz.")
        code = norm_code(arg)
        if not code:
            return self.say(chat, "Kullanım: /baglan XXX-XXX\n(Kod cihazın ekranında yazar.)")
        d = self.db.one("SELECT device_id FROM devices WHERE eslestirme_kodu=? "
                        "AND sahip_chat_id IS NULL", (code,))
        if not d:
            locked = self.fail(chat)
            return self.say(chat, "❌ Kod geçersiz." + (" 10 dk kilitlendi." if locked else ""))
        self.fails.pop(chat, None)
        self.db.q("UPDATE devices SET sahip_chat_id=?, eslestirme_kodu=NULL WHERE device_id=?",
                  (chat, d["device_id"]))
        self.say(chat, "✅ Cihaz bağlandı. Komutlar için /help yaz.")

    def c_ayril(self, chat, arg):
        dev = self.db.device_of_owner(chat)
        if not dev:
            return self.say(chat, "Bağlı cihazın yok.")
        did = dev["device_id"]
        self.db.q("UPDATE devices SET sahip_chat_id=NULL, eslestirme_kodu=? WHERE device_id=?",
                  (self.db.new_code(), did))
        self.db.q("DELETE FROM viewers WHERE device_id=?", (did,))
        self.db.q("DELETE FROM invites WHERE device_id=?", (did,))
        self.db.q("UPDATE queue SET tamam=2 WHERE device_id=? AND tamam=0", (did,))
        self.say(chat, "🔌 Cihaz ayrıldı. Yeni kod cihazın ekranında görünecek.")

    def c_davet(self, chat, arg):
        dev = self.db.device_of_owner(chat)
        if not dev:
            return self.say(chat, "Önce bir cihaz bağla: /baglan XXX-XXX")
        self.db.q("DELETE FROM invites WHERE bitis<?", (int(time.time()),))
        code = self.db.new_code()
        self.db.q("INSERT INTO invites(kod, device_id, bitis) VALUES(?,?,?)",
                  (code, dev["device_id"], int(time.time()) + INVITE_SECONDS))
        self.say(chat, f"👪 Yakının şunu yazsın:\n/izle {code}\nKod 24 saat geçerli, tek kullanımlık.")

    def c_izle(self, chat, arg):
        if self.locked(chat):
            return self.say(chat, "⏳ Çok fazla hatalı deneme. 10 dk sonra tekrar dene.")
        code = norm_code(arg)
        if not code:
            return self.say(chat, "Kullanım: /izle XXX-XXX")
        inv = self.db.one("SELECT * FROM invites WHERE kod=? AND bitis>=?", (code, int(time.time())))
        if not inv:
            locked = self.fail(chat)
            return self.say(chat, "❌ Davet kodu geçersiz." + (" 10 dk kilitlendi." if locked else ""))
        dev = self.db.one("SELECT * FROM devices WHERE device_id=?", (inv["device_id"],))
        if dev["sahip_chat_id"] == chat:
            return self.say(chat, "Bu zaten senin cihazın.")
        self.fails.pop(chat, None)
        self.db.q("INSERT OR IGNORE INTO viewers(device_id, chat_id) VALUES(?,?)",
                  (dev["device_id"], chat))
        self.db.q("DELETE FROM invites WHERE kod=?", (code,))
        self.say(chat, "👀 Artık bu cihazın bildirimlerini alacaksın.")
        if dev["sahip_chat_id"]:
            self.say(dev["sahip_chat_id"], "👪 Yeni yakın eklendi. Liste: /yakinlar")

    def c_yakinlar(self, chat, arg):
        dev = self.db.device_of_owner(chat)
        if not dev:
            return self.say(chat, "Bağlı cihazın yok.")
        rows = self.db.viewers(dev["device_id"])
        if not rows:
            return self.say(chat, "Yakın yok. Eklemek için /davet yaz.")
        lines = [f"{i}) {r['ad'] or r['chat_id']}" for i, r in enumerate(rows, 1)]
        self.say(chat, "👪 Yakınlar:\n" + "\n".join(lines) + "\nÇıkarmak için: /yakin_cikar 1")

    def c_yakin_cikar(self, chat, arg):
        dev = self.db.device_of_owner(chat)
        if not dev:
            return self.say(chat, "Bağlı cihazın yok.")
        rows = self.db.viewers(dev["device_id"])
        if not arg.isdigit() or not (1 <= int(arg) <= len(rows)):
            return self.say(chat, "Kullanım: /yakin_cikar 1 (liste için /yakinlar)")
        self.db.q("DELETE FROM viewers WHERE device_id=? AND chat_id=?",
                  (dev["device_id"], rows[int(arg) - 1]["chat_id"]))
        self.say(chat, "✅ Yakın çıkarıldı.")

    def c_rapor(self, chat, arg):
        dev = self.device_for(chat)
        if not dev:
            return self.say(chat, "Önce bir cihaz bağla: /baglan XXX-XXX")
        since = int(time.time()) - 7 * 86400
        rows = self.db.all("SELECT tur, COUNT(*) n FROM events WHERE device_id=? AND zaman>=? "
                           "AND tur IN ('alindi','kacirildi') GROUP BY tur",
                           (dev["device_id"], since))
        c = {r["tur"]: r["n"] for r in rows}
        a, k = c.get("alindi", 0), c.get("kacirildi", 0)
        if a + k == 0:
            return self.say(chat, "📊 Son 7 günde kayıt yok.")
        self.say(chat, f"📊 Son 7 gün\n✅ Alındı: {a}\n⚠️ Kaçırıldı: {k}\nUyum: %{round(100 * a / (a + k))}")

    # -- yonetici komutlari
    def c_admin(self, chat, arg):
        if not self.is_admin(chat):
            return self.say(chat, "Bu komut sadece yönetici içindir.")
        n_u = self.db.one("SELECT COUNT(*) n FROM users")["n"]
        devs = self.db.all("SELECT * FROM devices ORDER BY son_gorulme DESC LIMIT 20")
        n_d = self.db.one("SELECT COUNT(*) n FROM devices")["n"]
        n_p = self.db.one("SELECT COUNT(*) n FROM devices WHERE sahip_chat_id IS NOT NULL")["n"]
        lines = []
        for d in devs:
            ago = int(time.time()) - d["son_gorulme"] if d["son_gorulme"] else None
            lines.append(f"• {d['device_id']} sahip={d['sahip_chat_id'] or '-'} "
                         f"{'%d sn önce' % ago if ago is not None else 'hiç'}")
        self.say(chat, f"🛠 Yönetici\nKullanıcı: {n_u}, cihaz: {n_d} (bağlı: {n_p})\n" + "\n".join(lines))

    def c_engelle(self, chat, arg):
        if not self.is_admin(chat):
            return self.say(chat, "Bu komut sadece yönetici içindir.")
        if not arg.lstrip("-").isdigit() or int(arg) == self.admin:
            return self.say(chat, "Kullanım: /engelle CHAT_ID")
        self.db.q("INSERT OR IGNORE INTO users(chat_id, ad, rol, olusturma) VALUES(?,?,?,?)",
                  (int(arg), "", "kullanici", int(time.time())))
        self.db.q("UPDATE users SET engelli=1 WHERE chat_id=?", (int(arg),))
        self.say(chat, f"⛔ Engellendi: {arg}")

    def c_engeli_kaldir(self, chat, arg):
        if not self.is_admin(chat):
            return self.say(chat, "Bu komut sadece yönetici içindir.")
        if not arg.lstrip("-").isdigit():
            return self.say(chat, "Kullanım: /engeli_kaldir CHAT_ID")
        self.db.q("UPDATE users SET engelli=0 WHERE chat_id=?", (int(arg),))
        self.say(chat, f"✅ Engel kaldırıldı: {arg}")

    def c_sil_cihaz(self, chat, arg):
        if not self.is_admin(chat):
            return self.say(chat, "Bu komut sadece yönetici içindir.")
        cur = self.db.q("DELETE FROM devices WHERE device_id=?", (arg,))
        self.say(chat, "🗑 Cihaz silindi." if cur.rowcount else "Cihaz bulunamadı.")
    
    def c_duyuru(self, chat, arg):
        if not self.is_admin(chat):
            return self.say(chat, "Bu komut sadece yönetici içindir.")
        if not arg:
            return self.say(chat, "Kullanım: /duyuru Mesajınız")
        users = self.db.all("SELECT chat_id FROM users WHERE engelli=0")
        basarili, hatali = 0, 0
        for u in users:
            if u["chat_id"] == self.admin:
                continue
            if self.say(u["chat_id"], f"📢 Duyuru:\n{arg}"):
                basarili += 1
            else:
                hatali += 1
            time.sleep(0.05)  # Telegram spam limitine takılmamak için kısa bekleme
        self.say(chat, f"Duyuru tamamlandı.\nİletilen: {basarili} | Başarısız: {hatali}")

def poll_loop(tg, bot, stop):
    offset = 0
    try:   # sunucu kapaliyken birikmis eski mesajlari atla
        last = tg.updates(-1, timeout=0)
        if last:
            offset = last[-1]["update_id"] + 1
    except Exception:
        log.exception("başlangıç getUpdates")
    while not stop.is_set():
        try:
            updates = tg.updates(offset)
            TG_STATE.update(ok=True, last_ok=int(time.time()), error="")
            for upd in updates:
                offset = upd["update_id"] + 1
                try:
                    bot.handle_update(upd)
                except Exception:
                    log.exception("güncelleme işlenemedi")
                    activity("error", "Telegram mesajı işlenemedi", level="error")
        except Exception as e:
            TG_STATE.update(ok=False, error=str(e)[:120])
            log.exception("getUpdates")
            time.sleep(3)


# ------------------------------------------------------------------- cihaz API
class RegisterIn(BaseModel):
    device_id: str


class SendIn(BaseModel):
    text: str = ""
    to: str = "owner"                      # owner | all
    kb: Optional[str] = ""                 # alarm | ayar | ""
    viewer_text: Optional[str] = None      # yakinlara gidecek farkli metin
    edit_message_id: Optional[int] = None
    event: Optional[dict] = None           # {"tur": "alindi", "etiket": "Sabah"}
    mid: Optional[str] = None              # tekrar gönderimi ayıklamak için


class TakenIn(BaseModel):
    device_id: str
    label: str = ""
    action: str = "taken"                  # taken | snooze


def create_app(cfg, db, tg):
    app = FastAPI(title="MediBot")
    meds = Meds(SimpleNamespace(db=db, tg=tg))
    basic = HTTPBasic()

    def panel(c: HTTPBasicCredentials = Depends(basic)):
        pw = str(cfg.get("panel_pass") or cfg["reg_key"])
        if not hmac.compare_digest(c.password.encode(), pw.encode()):
            raise HTTPException(401, "yetkisiz", headers={"WWW-Authenticate": "Basic"})

    def auth(x_device_id: str = Header(...), x_device_key: str = Header(...)):
        row = db.one("SELECT * FROM devices WHERE device_id=?", (x_device_id,))
        if not row or not hmac.compare_digest(row["anahtar_hash"], sha(x_device_key)):
            raise HTTPException(401, "yetkisiz")
        return row

    @app.post("/register")
    def register(body: RegisterIn, x_reg_key: str = Header(default=""),
                 x_device_key: str = Header(default="")):
        if not hmac.compare_digest(x_reg_key, str(cfg["reg_key"])):
            raise HTTPException(401, "yetkisiz")
        if not DEVICE_ID_RE.match(body.device_id):
            raise HTTPException(422, "geçersiz device_id")
        row = db.one("SELECT * FROM devices WHERE device_id=?", (body.device_id,))
        if row and row["sahip_chat_id"] is not None:
            raise HTTPException(409, "cihaz zaten bağlı (önce /ayril)")
        # Cihaz anahtarını hâlâ biliyorsa yeni anahtar üretip eskisini geçersiz
        # kılmayalım: aynı anahtarı koru, yalnızca eşleştirme kodunu döndür.
        if row and x_device_key and hmac.compare_digest(row["anahtar_hash"], sha(x_device_key)):
            code = row["eslestirme_kodu"] or db.new_code()
            db.q("UPDATE devices SET eslestirme_kodu=?, son_gorulme=? WHERE device_id=?",
                 (code, int(time.time()), body.device_id))
            activity("register", f"{body.device_id} yeniden kayıt (anahtar korundu)",
                     device=body.device_id)
            return {"secret": "", "code": code, "paired": False}
        secret, code = secrets.token_hex(16), db.new_code()
        if row:
            db.q("UPDATE devices SET anahtar_hash=?, eslestirme_kodu=?, son_gorulme=? "
                 "WHERE device_id=?", (sha(secret), code, int(time.time()), body.device_id))
        else:
            db.q("INSERT INTO devices(device_id, anahtar_hash, eslestirme_kodu, olusturma) "
                 "VALUES(?,?,?,?)", (body.device_id, sha(secret), code, int(time.time())))
        activity("register", f"{body.device_id} kayıt oldu", device=body.device_id)
        return {"secret": secret, "code": code, "paired": False}

    # Tanıtım sitesi (8080) /health ve /device_status'u okuyabilsin.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["GET"],
        allow_headers=["*"],
    )

    @app.get("/health")
    def health():
        """Servis ayakta mı, kaç cihaz kayıtlı, son görülme ne zaman?
        Tanıtım sitesi ve jury demosu için kimlik gerektirmeyen özet."""
        def count(sql, args=()):
            try:
                row = db.one(sql, args)
                return int(row[0]) if row else 0
            except Exception:
                return None

        return {
            "ok": True,
            "uptime_s": int(time.time() - START_TS),
            "devices": count("SELECT COUNT(*) FROM devices"),
            "online": count("SELECT COUNT(*) FROM devices WHERE son_gorulme > ?",
                            (int(time.time()) - 30,)),
            "queued": count("SELECT COUNT(*) FROM queue WHERE tamam=0"),
            "telegram": {
                "ok": TG_STATE["ok"],
                "last_ok": TG_STATE["last_ok"],
                "error": TG_STATE["error"],
            },
        }

    @app.get("/devices", dependencies=[Depends(panel)])
    def devices():
        """Panele cihaz listesi. Gizli anahtar paylaşılmaz."""
        rows = db.all(
            "SELECT device_id, surum, son_gorulme, sahip_chat_id FROM devices "
            "ORDER BY COALESCE(son_gorulme, 0) DESC")
        now = int(time.time())
        out = []
        for r in rows:
            seen = r["son_gorulme"] or 0
            out.append({
                "id": r["device_id"],
                "fw": r["surum"],
                "last_seen": seen,
                "online": (now - seen) < 30 if seen else False,
                "paired": r["sahip_chat_id"] is not None,
            })
        return {"devices": out}

    @app.get("/logs", dependencies=[Depends(panel)])
    def logs(limit: int = 60):
        """Paneldaki canlı akış: son Telegram / cihaz olayları."""
        limit = max(1, min(int(limit), 120))
        with ACTIVITY_LOCK:
            items = list(ACTIVITY)
        return {"logs": items[-limit:][::-1]}

    @app.get("/commands", dependencies=[Depends(panel)])
    def commands(limit: int = 8):
        """Son komutlar ve durumları."""
        limit = max(1, min(int(limit), 30))
        rows = db.all(
            "SELECT q.id, q.device_id, q.komut, q.zaman, q.tamam, u.ad "
            "FROM queue q LEFT JOIN users u ON u.chat_id=q.chat_id "
            "ORDER BY q.id DESC LIMIT ?", (limit,))
        adlar = {0: "bekliyor", 1: "iletildi", 2: "süresi geçti"}
        out = []
        for r in rows:
            out.append({
                "id": r["id"],
                "device": r["device_id"],
                "text": mask(r["komut"]),
                "at": r["zaman"],
                "status": adlar.get(r["tamam"], "?"),
                "who": r["ad"] or "",
            })
        return {"commands": out}

    @app.get("/", response_class=HTMLResponse, dependencies=[Depends(panel)])
    def dashboard():
        """Basit sunucu paneli: durum, cihazlar ve kurulum adımları."""
        path = os.path.join(BASE_DIR, "dashboard.html")
        try:
            with open(path, encoding="utf-8") as f:
                return HTMLResponse(f.read())
        except OSError:
            return HTMLResponse(
                "<h1>MediBot</h1><p>dashboard.html bulunamadı.</p>",
                status_code=500)

    @app.get("/meds")
    def meds_list(device_id: str = "", x_panel_key: str = Header(default=""),
                  x_reg_key: str = Header(default="")):
        """Mobil uygulama için salt okunur ilaç listesi.

        Panel şifresi (X-Panel-Key) veya kayıt anahtarı (X-Reg-Key) kabul
        edilir; ikisi de aynı olabilir. device_id verilirse yalnızca o cihazın
        ilaçları döner. Verilmezse panel uyumluluğu için tümü döner.
        """
        pw = str(cfg.get("panel_pass") or cfg["reg_key"])
        rk = str(cfg["reg_key"])
        if not (hmac.compare_digest(x_panel_key.encode(), pw.encode())
                or hmac.compare_digest(x_reg_key.encode(), rk.encode())):
            raise HTTPException(401, "yetkisiz")
        did = (device_id or "").strip()
        if did:
            if not DEVICE_ID_RE.match(did):
                raise HTTPException(422, "geçersiz device_id")
            rows = db.all("SELECT * FROM meds WHERE device_id=? ORDER BY ad", (did,))
        else:
            rows = db.all("SELECT * FROM meds ORDER BY ad")
        return {"meds": [medinfo(m) for m in rows]}

    @app.get("/device_status")
    def device_status(device_id: str = "", x_reg_key: str = Header(default="")):
        """Uygulama, provisioning sonrasi cihazin gercekten internete cikip
        sunucuya ulastigini dogrulamak icin kullanir. Boylece yanlis Wi-Fi
        sifresi 'basarili' gibi gorunmez. Eslesme kodu da dondurulur ki
        uygulama bunu ekranda gosterebilsin (LCD gerekmez)."""
        if not hmac.compare_digest(x_reg_key, str(cfg["reg_key"])):
            raise HTTPException(401, "yetkisiz")
        row = db.one(
            "SELECT son_gorulme, surum, sahip_chat_id, eslestirme_kodu "
            "FROM devices WHERE device_id=?",
            (device_id,))
        if not row:
            return {"online": False, "last_seen": 0, "paired": False,
                    "code": None, "fw": None}
        now = int(time.time())
        seen = row["son_gorulme"] or 0
        paired = row["sahip_chat_id"] is not None
        return {
            "online": (now - seen) < 30,
            "last_seen": seen,
            "paired": paired,
            # Kod eşleşmiş olsa da döner: uygulama cihazın kendi kodunu
            # gösterebilsin (LCD yok). Kod yalnızca reg_key ile okunabilir.
            "code": row["eslestirme_kodu"],
            "fw": row["surum"],
        }

    @app.post("/taken")
    def taken(body: TakenIn, x_panel_key: str = Header(default=""),
              x_reg_key: str = Header(default="")):
        """Telefondan tek dokunuşla 'Aldım' / 'Ertele'.

        Cihazın kuyruğuna /aldim veya /ertele komutu eklenir; cihaz bir sonraki
        /poll çağrısında komutu alıp alarmı kapatır. Böylece telefon ve ESP32
        alarm durumu senkron kalır."""
        pw = str(cfg.get("panel_pass") or cfg["reg_key"])
        rk = str(cfg["reg_key"])
        if not (hmac.compare_digest(x_panel_key.encode(), pw.encode())
                or hmac.compare_digest(x_reg_key.encode(), rk.encode())):
            raise HTTPException(401, "yetkisiz")
        did = (body.device_id or "").strip()
        if not DEVICE_ID_RE.match(did):
            raise HTTPException(422, "geçersiz device_id")
        row = db.one("SELECT sahip_chat_id, son_gorulme FROM devices WHERE device_id=?",
                     (did,))
        if not row:
            raise HTTPException(404, "cihaz bulunamadı")
        cmd = "/ertele" if body.action == "snooze" else "/aldim"
        db.q("INSERT INTO queue(device_id, chat_id, komut, zaman) VALUES(?,?,?,?)",
             (did, row["sahip_chat_id"], cmd, int(time.time())))
        online = (int(time.time()) - (row["son_gorulme"] or 0)) < 30
        activity("taken", f"{did}: telefon → {cmd}", device=did)
        return {"ok": True, "queued": True, "online": online, "command": cmd}


    @app.get("/poll")
    def poll(ack: int = 0, dev=Depends(auth), x_fw: str = Header(default="")):
        now, did = int(time.time()), dev["device_id"]
        db.q("UPDATE devices SET son_gorulme=?, surum=? WHERE device_id=?", (now, x_fw[:16], did))
        if ack > 0:
            db.q("UPDATE queue SET tamam=1 WHERE device_id=? AND id<=? AND tamam=0", (did, ack))
        db.q("UPDATE queue SET tamam=2 WHERE device_id=? AND tamam=0 AND zaman<?",
             (did, now - int(cfg["command_ttl_s"])))
        for r in db.all("SELECT id, komut FROM queue WHERE device_id=? AND tamam<>0 "
                        "AND id>(SELECT COALESCE(MAX(id),0)-50 FROM queue)", (did,)):
            if mask(r["komut"]) != r["komut"]:
                db.q("UPDATE queue SET komut=? WHERE id=?", (mask(r["komut"]), r["id"]))
        rows = db.all("SELECT id, komut FROM queue WHERE device_id=? AND tamam=0 "
                      "ORDER BY id LIMIT 5", (did,))
        fresh = db.one("SELECT sahip_chat_id, eslestirme_kodu FROM devices WHERE device_id=?", (did,))
        paired = fresh["sahip_chat_id"] is not None
        return {"paired": paired, "code": None if paired else fresh["eslestirme_kodu"],
                "commands": [{"id": r["id"], "text": r["komut"]} for r in rows]}

    @app.post("/send")
    def send(body: SendIn, dev=Depends(auth)):
        fresh = db.one("SELECT sahip_chat_id FROM devices WHERE device_id=?", (dev["device_id"],))
        owner = fresh["sahip_chat_id"]
        if owner is None:
            raise HTTPException(409, "cihaz bağlı değil")
        if body.mid:
            cur = db.q("INSERT OR IGNORE INTO seen VALUES(?,?,?)",
                       (dev["device_id"], body.mid[:40], int(time.time())))
            if not cur.rowcount:
                return {"ok": True, "message_id": None, "duplicate": True}
        if body.event and body.event.get("tur"):
            tur = str(body.event["tur"])[:20]
            etiket = str(body.event.get("etiket") or "")[:20]
            db.q("INSERT INTO events(device_id, tur, etiket, zaman) VALUES(?,?,?,?)",
                 (dev["device_id"], tur, etiket, int(time.time())))
            meds.on_event(dev["device_id"], tur, etiket)
            activity("event", f"{tur} · {etiket}".strip(" ·"), device=dev["device_id"])
        if body.text:
            activity("device", body.text, device=dev["device_id"])
        mid = None
        if body.mid and body.text and not body.edit_message_id:
            # hemen cevap ver, Telegram'a arka plandaki kuyruk göndersin
            meds.push(owner, body.text, body.kb)
            if body.to == "all":
                for v in db.viewers(dev["device_id"]):
                    meds.push(v["chat_id"], body.viewer_text or body.text)
        elif body.text:
            if body.edit_message_id:
                ok = tg.edit(owner, body.edit_message_id, body.text)
                mid = body.edit_message_id if ok else None
            else:
                mid = tg.send(owner, body.text, KB.get(body.kb or ""))
            if mid is None:
                raise HTTPException(502, "telegram gönderemedi")
            if body.to == "all" and not body.edit_message_id:
                for v in db.viewers(dev["device_id"]):
                    try:
                        tg.send(v["chat_id"], body.viewer_text or body.text)
                    except Exception:
                        log.exception("yakına gönderilemedi")
        return {"ok": True, "message_id": mid}

    return app


def worker(meds, stop):
    last = 0
    started = time.time()
    while not stop.is_set():
        try:
            meds.flush(KB)
            # açılışta cihazlara bağlanma süresi tanı
            if time.time() - last > 60 and time.time() - started > 60:
                last = time.time()
                meds.check_offline()
                meds.check_stock()
        except Exception:
            log.exception("arka plan işi")
        stop.wait(1)


def lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except Exception:
        return "BILGISAYAR_IP"


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    cfg = load_cfg()
    db = DB(cfg["db_path"])
    tg = Telegram(cfg["bot_token"])
    bot = Bot(cfg, db, tg)
    try:
        tg.set_commands(COMMANDS)
    except Exception:
        log.exception("komut menüsü ayarlanamadı")
    stop = threading.Event()
    threading.Thread(target=poll_loop, args=(tg, bot, stop), daemon=True).start()
    threading.Thread(target=worker, args=(bot.meds, stop), daemon=True).start()
    port = int(cfg["port"])
    print(f"\nMediBot sunucusu hazır. ESP32'de sunucu adresi: http://{lan_ip()}:{port}\n")
    uvicorn.run(create_app(cfg, db, tg), host="0.0.0.0", port=port, log_level="warning")


if __name__ == "__main__":
    main()
