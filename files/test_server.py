import time
import pytest
from fastapi.testclient import TestClient
import server as S

ADMIN, OWNER, VIEWER, STRANGER = 1000, 2001, 2002, 2003


class FakeTG:
    def __init__(self):
        self.sent, self.edited, self.cbs, self.n = [], [], [], 100

    def send(self, chat_id, text, kb=None):
        self.n += 1
        self.sent.append((chat_id, text, kb, self.n))
        return self.n

    def edit(self, chat_id, mid, text):
        self.edited.append((chat_id, mid, text))
        return True

    def answer_cb(self, qid):
        self.cbs.append(qid)

    def to(self, chat):
        return [s for s in self.sent if s[0] == chat]

    def last(self, chat):
        return self.to(chat)[-1][1]


@pytest.fixture
def env():
    cfg = {"bot_token": "x", "admin_id": ADMIN, "reg_key": "RK", "db_path": ":memory:",
           "port": 0, "offline_after_s": 45, "command_ttl_s": 120}
    db, tg = S.DB(":memory:"), FakeTG()
    bot = S.Bot(cfg, db, tg)
    client = TestClient(S.create_app(cfg, db, tg))
    return cfg, db, tg, bot, client


def register(client, did="ESP32-AABBCC"):
    r = client.post("/register", json={"device_id": did}, headers={"X-Reg-Key": "RK"})
    assert r.status_code == 200, r.text
    j = r.json()
    return {"X-Device-Id": did, "X-Device-Key": j["secret"]}, j["code"]


def pair(env, chat=OWNER):
    cfg, db, tg, bot, client = env
    h, code = register(client)
    bot.handle_text(chat, "Ali", f"/baglan {code}")
    return h, code


def test_register_requires_key(env):
    client = env[4]
    assert client.post("/register", json={"device_id": "ESP32-AABBCC"}).status_code == 401
    assert client.post("/register", json={"device_id": "x"}, headers={"X-Reg-Key": "RK"}).status_code == 422


def test_pairing_flow(env):
    cfg, db, tg, bot, client = env
    h, code = register(client)
    assert len(code) == 7 and code[3] == "-"
    p = client.get("/poll", headers=h).json()
    assert p["paired"] is False and p["code"] == code
    bot.handle_text(OWNER, "Ali", "/baglan ZZZ-999")
    assert "geçersiz" in tg.last(OWNER)
    bot.handle_text(OWNER, "Ali", "/baglan " + code.lower().replace("-", ""))   # tire ve kucuk harf toleransi
    assert "bağlandı" in tg.last(OWNER)
    p = client.get("/poll", headers=h).json()
    assert p["paired"] is True and p["code"] is None
    # kod tek kullanimlik
    bot.handle_text(STRANGER, "Veli", f"/baglan {code}")
    assert "geçersiz" in tg.last(STRANGER)


def test_bruteforce_lock(env):
    cfg, db, tg, bot, client = env
    register(client)
    for _ in range(5):
        bot.handle_text(STRANGER, "Veli", "/baglan AAA-AAA")
    assert "kilitlendi" in tg.last(STRANGER)
    bot.handle_text(STRANGER, "Veli", "/baglan AAA-AAA")
    assert "hatalı deneme" in tg.last(STRANGER)


def test_commands_forwarded_and_ack(env):
    cfg, db, tg, bot, client = env
    h, _ = pair(env)
    bot.handle_text(OWNER, "Ali", "/liste")
    bot.handle_text(OWNER, "Ali", "Sabah")          # diyalog cevabi da gider
    assert "çevrimdışı" in tg.last(OWNER)            # cihaz henuz poll etmedi
    cmds = client.get("/poll", headers=h).json()["commands"]
    assert [c["text"] for c in cmds] == ["/liste", "Sabah"]
    again = client.get("/poll", headers=h).json()["commands"]
    assert len(again) == 2                           # ack yok, tekrar gelir
    done = client.get(f"/poll?ack={cmds[-1]['id']}", headers=h).json()["commands"]
    assert done == []


def test_callback_query(env):
    cfg, db, tg, bot, client = env
    h, _ = pair(env)
    bot.handle_update({"update_id": 1, "callback_query": {
        "id": "cb1", "from": {"id": OWNER, "first_name": "Ali"}, "data": "/aldim",
        "message": {"chat": {"id": OWNER, "type": "private"}}}})
    assert tg.cbs == ["cb1"]
    assert client.get("/poll", headers=h).json()["commands"][0]["text"] == "/aldim"


def test_group_chats_ignored(env):
    cfg, db, tg, bot, client = env
    bot.handle_update({"update_id": 1, "message": {"text": "/start", "chat": {"id": -5, "type": "group"},
                                                   "from": {"first_name": "x"}}})
    assert tg.sent == []


def test_stale_commands_expire(env):
    cfg, db, tg, bot, client = env
    h, _ = pair(env)
    bot.handle_text(OWNER, "Ali", "/aldim")
    db.q("UPDATE queue SET zaman=?", (int(time.time()) - 500,))
    assert client.get("/poll", headers=h).json()["commands"] == []


def test_send_edit_and_viewers(env):
    cfg, db, tg, bot, client = env
    h, _ = pair(env)
    bot.handle_text(OWNER, "Ali", "/davet")
    code = tg.last(OWNER).split("/izle ")[1].split("\n")[0]
    bot.handle_text(VIEWER, "Ayşe", f"/izle {code}")
    assert "bildirim" in tg.last(VIEWER)
    r = client.post("/send", headers=h, json={"text": "💊 İlaç zamanı! (Sabah)\nButona bas.", "kb": "alarm",
                                               "to": "all", "viewer_text": "💊 İlaç zamanı (Sabah)",
                                               "event": {"tur": "alarm", "etiket": "Sabah"}})
    j = r.json()
    assert j["ok"] and j["message_id"]
    owner_msg = tg.to(OWNER)[-1]
    assert owner_msg[2] == S.KB["alarm"]
    assert tg.last(VIEWER) == "💊 İlaç zamanı (Sabah)"
    assert tg.to(VIEWER)[-1][2] is None
    r = client.post("/send", headers=h, json={"text": "güncel", "edit_message_id": j["message_id"]})
    assert r.json()["message_id"] == j["message_id"] and tg.edited[-1][2] == "güncel"
    # izleyici komut veremez
    bot.handle_text(VIEWER, "Ayşe", "/aldim")
    assert "sadece izliyorsun" in tg.last(VIEWER)
    assert client.get("/poll", headers=h).json()["commands"] == []
    # davet tek kullanimlik
    bot.handle_text(STRANGER, "Veli", f"/izle {code}")
    assert "geçersiz" in tg.last(STRANGER)


def test_viewer_removal(env):
    cfg, db, tg, bot, client = env
    pair(env)
    bot.handle_text(OWNER, "Ali", "/davet")
    code = tg.last(OWNER).split("/izle ")[1].split("\n")[0]
    bot.handle_text(VIEWER, "Ayşe", f"/izle {code}")
    bot.handle_text(OWNER, "Ali", "/yakinlar")
    assert "Ayşe" in tg.last(OWNER)
    bot.handle_text(OWNER, "Ali", "/yakin_cikar 1")
    assert db.viewers(db.device_of_owner(OWNER)["device_id"]) == []


def test_auth_required(env):
    client = env[4]
    assert client.get("/poll").status_code == 422
    assert client.get("/poll", headers={"X-Device-Id": "NOPE-123456", "X-Device-Key": "k"}).status_code == 401
    h, _ = register(client)
    bad = dict(h, **{"X-Device-Key": "yanlis"})
    assert client.get("/poll", headers=bad).status_code == 401
    assert client.post("/send", headers=h, json={"text": "x"}).status_code == 409   # bagli degil


def test_report(env):
    cfg, db, tg, bot, client = env
    h, _ = pair(env)
    for t in ["alindi", "alindi", "alindi", "kacirildi"]:
        client.post("/send", headers=h, json={"event": {"tur": t, "etiket": "Sabah"}})
    bot.handle_text(OWNER, "Ali", "/rapor")
    assert "%75" in tg.last(OWNER)


def test_unpair(env):
    cfg, db, tg, bot, client = env
    h, code = pair(env)
    bot.handle_text(OWNER, "Ali", "/ayril")
    p = client.get("/poll", headers=h).json()
    assert p["paired"] is False and p["code"] and p["code"] != code
    bot.handle_text(OWNER, "Ali", "/liste")
    assert "Önce cihazını bağla" in tg.last(OWNER)
    # cihaz yeniden kayit olabilir (bagli degilken)
    assert client.post("/register", json={"device_id": "ESP32-AABBCC"}, headers={"X-Reg-Key": "RK"}).status_code == 200


def test_admin_and_block(env):
    cfg, db, tg, bot, client = env
    pair(env)
    bot.handle_text(OWNER, "Ali", "/admin")
    assert "sadece yönetici" in tg.last(OWNER)
    bot.handle_text(ADMIN, "Yakup", "/admin")
    assert "Kullanıcı: 2" in tg.last(ADMIN) and "ESP32-AABBCC" in tg.last(ADMIN)
    bot.handle_text(ADMIN, "Yakup", f"/engelle {STRANGER}")
    n = len(tg.sent)
    bot.handle_text(STRANGER, "Veli", "/start")
    assert len(tg.sent) == n                      # engelli kullaniciya cevap yok
    bot.handle_text(ADMIN, "Yakup", f"/engeli_kaldir {STRANGER}")
    bot.handle_text(STRANGER, "Veli", "/start")
    assert "/baglan" in tg.last(STRANGER)
    bot.handle_text(ADMIN, "Yakup", "/sil_cihaz ESP32-AABBCC")
    assert "silindi" in tg.last(ADMIN)


def test_already_paired_conflict(env):
    cfg, db, tg, bot, client = env
    pair(env)
    r = client.post("/register", json={"device_id": "ESP32-AABBCC"}, headers={"X-Reg-Key": "RK"})
    assert r.status_code == 409
