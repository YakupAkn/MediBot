"""İlaç/stok yönetimi, hatırlatmalar, güvenli mesaj kuyruğu ve gizleme."""
import datetime as dt
import logging
import re
import time

log = logging.getLogger("medibot")

# öncelik: (ad, kaç gün önceden, yakınlara da gitsin mi)
PRIO = {"1": ("Düşük", 1, False), "2": ("Düşük-Orta", 1, False),
        "3": ("Orta", 2, False), "4": ("Yüksek", 3, True)}
OFFLINE_ALERT_S = 300
DIALOG_TTL_S = 300

SCHEMA = """
CREATE TABLE IF NOT EXISTS meds(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
  ad TEXT NOT NULL, oncelik TEXT NOT NULL, recete TEXT, stok INTEGER NOT NULL,
  doz INTEGER NOT NULL, gunluk INTEGER NOT NULL, son_alim INTEGER, uyari_gunu TEXT);
CREATE TABLE IF NOT EXISTS seen(
  device_id TEXT, msg_id TEXT, zaman INTEGER, PRIMARY KEY(device_id, msg_id));
CREATE TABLE IF NOT EXISTS outbox(
  id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER, text TEXT, kb TEXT,
  deneme INTEGER NOT NULL DEFAULT 0, sonraki INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS offline(device_id TEXT PRIMARY KEY);
"""

# ---------------- gizleme
ARGS_OK = {"/sil", "/saat", "/esik", "/debug", "/sec", "/stok", "/ilacsil", "/yakin_cikar", "/wifi"}
BARE_OK = ARGS_OK | {"/aldim", "/ertele", "/durum", "/bugun", "/liste", "/ekle", "/ayarlar",
                     "/wifi", "/debugtoggle", "/rapor", "/baglan", "/izle", "/davet", "/ayril",
                     "/iptal", "/help", "/start", "/yakinlar", "/ilaclar", "/admin",
                     "/alarmekle", "/duyuru"}


def mask(text):
    """Komut olmayan her yazı (WiFi şifresi olabilir) ve kodlar gizlenir."""
    cmd, _, arg = (text or "").strip().partition(" ")
    cmd = cmd.split("@")[0].lower()
    if cmd not in BARE_OK:
        return "•••"
    if not arg:
        return cmd
    return f"{cmd} {arg}" if cmd in ARGS_OK or cmd == "/alarmekle" else f"{cmd} •••"


def days_left(m):
    return m["stok"] // max(1, m["doz"] * m["gunluk"])


def medinfo(m):
    d = days_left(m)
    name, lead, _ = PRIO[m["oncelik"]]
    bitis = "bitti" if m["stok"] <= 0 else ("bugün" if d <= 0 else f"{dt.date.today() + dt.timedelta(days=d):%d.%m.%Y}")
    return {"ad": m["ad"], "oncelik": name, "stok": m["stok"], "gun": d, "az": d <= lead,
            "bitis": bitis,
            "son": dt.datetime.fromtimestamp(m["son_alim"]).strftime("%d.%m %H:%M") if m["son_alim"] else "henüz yok"}


def summary(m):
    d = days_left(m)
    end = dt.date.today() + dt.timedelta(days=d)
    last = dt.datetime.fromtimestamp(m["son_alim"]).strftime("%d.%m %H:%M") if m["son_alim"] else "henüz yok"
    kalan = "Stok bitti (bugün)" if m["stok"] <= 0 else (
        "Tahmini bitiş: bugün (~0 gün)" if d <= 0 else f"Tahmini bitiş: {end:%d.%m.%Y} (~{d} gün)")
    s = (f"💊 {m['ad']} ({PRIO[m['oncelik']][0]})\nReçete: {m['recete']}\nStok: {m['stok']} adet\n"
         f"Son alım: {last}\n{kalan}")
    if d <= PRIO[m["oncelik"]][1] and m["stok"] > 0:
        s += "\n⚠️ Stoğun yakında bitebilir!"
    elif m["stok"] <= 0:
        s += "\n⛔ Stok bitti, eczaneden temin et."
    return s


class Meds:
    def __init__(self, bot):
        self.bot, self.db, self.tg = bot, bot.db, bot.tg
        self.dialogs = {}   # chat -> {"step":..., "t":..., ...}
        with self.db.lock:
            self.db.c.executescript(SCHEMA)

    # ---------------- kuyruk
    def push(self, chat, text, kb=""):
        self.db.q("INSERT INTO outbox(chat_id, text, kb) VALUES(?,?,?)", (chat, text, kb or ""))

    def notify(self, device_id, text, viewers=False, kb=""):
        d = self.db.one("SELECT sahip_chat_id FROM devices WHERE device_id=?", (device_id,))
        if not d or d["sahip_chat_id"] is None:
            return
        self.push(d["sahip_chat_id"], text, kb)
        if viewers:
            for v in self.db.viewers(device_id):
                self.push(v["chat_id"], text)

    def flush(self, keyboards):
        now = int(time.time())
        for r in self.db.all("SELECT * FROM outbox WHERE sonraki<=? ORDER BY id LIMIT 20", (now,)):
            try:
                ok = self.tg.send(r["chat_id"], r["text"], keyboards.get(r["kb"])) is not None
            except Exception:
                log.exception("kuyruk gönderimi")
                ok = False
            if ok or r["deneme"] >= 20:
                self.db.q("DELETE FROM outbox WHERE id=?", (r["id"],))
            else:
                self.db.q("UPDATE outbox SET deneme=deneme+1, sonraki=? WHERE id=?",
                          (now + min(60, 2 ** r["deneme"]), r["id"]))

    # ---------------- olaylar ve periyodik kontroller
    def on_event(self, device_id, tur, etiket):
        m = self.db.one("SELECT * FROM meds WHERE device_id=? AND ad=?", (device_id, etiket))
        if not m:
            return
        if tur == "alindi":
            self.db.q("UPDATE meds SET stok=MAX(0, stok-doz), son_alim=? WHERE id=?",
                      (int(time.time()), m["id"]))
            self.check_stock()
        elif tur == "kacirildi" and m["oncelik"] == "4":
            self.notify(device_id, f"🚨 YÜKSEK ÖNCELİKLİ ilaç kaçırıldı: {m['ad']}. Lütfen kontrol edin.", True)

    def check_stock(self):
        today = dt.date.today().isoformat()
        for m in self.db.all("SELECT * FROM meds"):
            _, lead, viewers = PRIO[m["oncelik"]]
            if days_left(m) <= lead and m["uyari_gunu"] != today:
                baslik = "⛔ Stok bitti" if m["stok"] <= 0 else "🔔 Stok uyarısı"
                self.notify(m["device_id"], baslik + "\n" + summary(m), viewers)
                self.db.q("UPDATE meds SET uyari_gunu=? WHERE id=?", (today, m["id"]))

    def check_offline(self):
        limit = int(time.time()) - OFFLINE_ALERT_S
        for d in self.db.all("SELECT device_id, son_gorulme FROM devices WHERE sahip_chat_id IS NOT NULL"):
            did = d["device_id"]
            was = self.db.one("SELECT 1 FROM offline WHERE device_id=?", (did,))
            if d["son_gorulme"] < limit and not was:
                self.db.q("INSERT INTO offline VALUES(?)", (did,))
                self.notify(did, "📴 MediBot 5 dakikadır çevrimdışı. Elektriği ve Wi-Fi'yi kontrol edin.", True)
            elif d["son_gorulme"] >= limit and was:
                self.db.q("DELETE FROM offline WHERE device_id=?", (did,))
                self.notify(did, "✅ MediBot tekrar çevrimiçi.", True)

    # ---------------- sohbet akışı
    def ask(self, chat, text, buttons=None):
        kb = [[{"text": t, "callback_data": f"/sec {v}"}] for t, v in buttons] if buttons else None
        try:
            self.tg.send(chat, text, kb)
        except Exception:
            log.exception("mesaj gönderilemedi")

    def list_meds(self, did):
        return self.db.all("SELECT * FROM meds WHERE device_id=? ORDER BY id", (did,))

    def handle(self, chat, text):
        """True dönerse mesaj burada işlendi, cihaza gitmez."""
        cmd, _, arg = text.partition(" ")
        cmd, arg = cmd.split("@")[0], arg.strip()
        d = self.dialogs.get(chat)
        if d and time.time() - d["t"] > DIALOG_TTL_S:
            d = self.dialogs.pop(chat) and None
        if cmd.startswith("/") and cmd != "/sec":
            if d:
                del self.dialogs[chat]
                if cmd == "/iptal":
                    self.ask(chat, "İptal edildi.")
                    return True
            if cmd not in ("/ekle", "/ilaclar", "/stok", "/ilacsil"):
                return False
        elif not d:
            return False
        dev = self.db.device_of_owner(chat)
        if not dev:
            self.dialogs.pop(chat, None)
            return False
        did = dev["device_id"]
        if cmd == "/ekle":
            self.dialogs[chat] = {"step": "tur", "t": time.time()}
            self.ask(chat, "Ne ekleyelim?", [("💊 İlaç", "ilac"), ("⏰ Alarm", "alarm")])
        elif cmd == "/ilaclar":
            rows = self.list_meds(did)
            self.ask(chat, "\n\n".join(f"#{i} " + summary(m) for i, m in enumerate(rows, 1))
                     or "Kayıtlı ilaç yok. /ekle yaz.")
        elif cmd in ("/stok", "/ilacsil"):
            a, rows = arg.split(), self.list_meds(did)
            need = 2 if cmd == "/stok" else 1
            if len(a) != need or not all(x.isdecimal() and len(x) < 6 for x in a) or not 1 <= int(a[0]) <= len(rows):
                self.ask(chat, "Kullanım: /stok 1 30 veya /ilacsil 1 (numaralar /ilaclar'da)")
            elif cmd == "/stok":
                mid = rows[int(a[0]) - 1]["id"]
                self.db.q("UPDATE meds SET stok=?, uyari_gunu=NULL WHERE id=?", (int(a[1]), mid))
                self.ask(chat, summary(self.db.one("SELECT * FROM meds WHERE id=?", (mid,))))
            else:
                self.db.q("DELETE FROM meds WHERE id=?", (rows[int(a[0]) - 1]["id"],))
                self.ask(chat, "İlaç silindi. Alarmını da silmek için /liste ve /sil kullan.")
        else:
            d["t"] = time.time()
            self.step(chat, did, d, arg if cmd == "/sec" else text)
        return True

    def step(self, chat, did, d, v):
        s = d["step"]
        num = int(v) if v.isdecimal() and len(v) < 6 else None

        def go(step, question, buttons=None):
            d["step"] = step
            self.ask(chat, question, buttons)

        if s == "tur" and v == "ilac":
            go("ad", "İlacın adı? (kısa yaz, en fazla 15 karakter)")
        elif s == "tur" and v == "alarm":
            go("sec", "Hangi ilaç?",
               [(m["ad"], str(m["id"])) for m in self.list_meds(did)] + [("➕ Yeni ilaç", "yeni")])
            d["alarm"] = True
        elif s == "sec" and v == "yeni":
            go("ad", "İlacın adı? (en fazla 15 karakter)")
        elif s == "sec" and num:
            m = self.db.one("SELECT ad FROM meds WHERE id=? AND device_id=?", (num, did))
            if m:
                d["ad"] = m["ad"]
                go("saat", "Alarm saati? (örn. 09:30)")
        elif s == "ad":
            name = " ".join(v.replace("|", "/").replace(";", ",").split())
            # cihazdaki etiket 15 bayt; Türkçe harfler 2 bayt
            if not name or len(name.encode()) > 15:
                self.ask(chat, "Ad çok uzun ya da boş, daha kısa yaz.")
            elif self.db.one("SELECT 1 FROM meds WHERE device_id=? AND ad=?", (did, name)):
                self.ask(chat, "Bu ilaç zaten var, başka ad yaz.")
            else:
                d["ad"] = name
                go("oncelik", "Öncelik düzeyi?", [(p[0], k) for k, p in PRIO.items()])
        elif s == "oncelik" and v in PRIO:
            d["oncelik"] = v
            go("recete", "Reçete tarihi? (GG.AA.YYYY ya da 'bugün')")
        elif s == "recete":
            try:
                day = dt.date.today() if v.lower() == "bugün" else dt.datetime.strptime(v, "%d.%m.%Y").date()
            except ValueError:
                return self.ask(chat, "Tarih örneği: 13.12.2026")
            d["recete"] = f"{day:%d.%m.%Y}"
            go("stok", "Elinde kaç adet var?")
        elif s == "stok" and num is not None:
            d["stok"] = num
            go("doz", "Her seferde kaç adet alınıyor?")
        elif s == "doz" and num:
            d["doz"] = num
            go("gunluk", "Günde kaç kez?")
        elif s == "gunluk" and num:
            cur = self.db.q("INSERT INTO meds(device_id, ad, oncelik, recete, stok, doz, gunluk) "
                            "VALUES(?,?,?,?,?,?,?)", (did, d["ad"], d["oncelik"], d["recete"],
                                                      d["stok"], d["doz"], num))
            self.ask(chat, "✅ Kaydedildi\n" + summary(
                self.db.one("SELECT * FROM meds WHERE id=?", (cur.lastrowid,))))
            if d.get("alarm"):
                go("saat", "Alarm saati? (örn. 09:30)")
            else:
                del self.dialogs[chat]
            self.check_stock()
        elif s == "saat":
            t = re.fullmatch(r"([01]?\d|2[0-3])[:.]([0-5]\d)", v)
            if not t:
                return self.ask(chat, "Saat örneği: 09:30")
            del self.dialogs[chat]
            self.bot.forward(chat, f"/alarmekle {int(t[1]):02d}:{t[2]} {d['ad']}")
            self.ask(chat, "📤 Cihaza gönderildi. 'Kaydedildi' mesajı gelince tamamdır.")
        else:
            self.ask(chat, "Anlamadım, tekrar dene ya da /iptal yaz.")
