# MediBot sunucusu

Telegram botu ile ESP32 cihazlar arasındaki köprü. Veritabanı (SQLite) bu bilgisayarda `medibot.db` dosyasında durur.

## Kurulum
1. Python 3.10+ kur, sonra: `pip install -r requirements.txt`
2. `config.example.json` dosyasını `config.json` olarak kopyala ve doldur:
   - `bot_token`: BotFather'dan aldığın token
   - `admin_id`: senin sohbet ID'n (değişmez, yönetici sensin)
   - `reg_key`: cihazların kayıt olurken kullanacağı gizli anahtar (ESP32 kodunda da aynısı olacak)
3. Çalıştır: `python server.py` (ekranda ESP32 için sunucu adresi yazar, örn. `http://192.168.1.20:8000`)
4. Windows güvenlik duvarı sorarsa özel ağlara izin ver. ESP32 ve bilgisayar aynı Wi-Fi'da olmalı.

## Test
`pip install pytest httpx` ve `python -m pytest -q` (14 test, Telegram'a bağlanmaz).

## Telegram komutları
- Kullanıcı: `/baglan XXX-XXX`, `/ayril`, `/davet`, `/izle XXX-XXX`, `/yakinlar`, `/yakin_cikar N`, `/rapor`
- Diğer her mesaj ve komut cihaza iletilir (sadece cihaz sahibinden)
- Yönetici (`admin_id`): `/admin`, `/engelle ID`, `/engeli_kaldir ID`, `/sil_cihaz CIHAZ_ID`

## Cihaz API'si (ESP32 için)
Kimlik: `X-Device-Id` ve `X-Device-Key` başlıkları.
- `POST /register` (başlık `X-Reg-Key`) gövde `{"device_id":"ESP32-AABBCC"}` -> `{"secret","code"}`. Secret NVS'e kaydedilir, code LCD'de gösterilir.
- `GET /poll?ack=N` -> `{"paired","code","commands":[{"id","text"}]}`. İşlenen son komutun id'si bir sonraki poll'da `ack` olarak gönderilir. 120 sn'den eski komutlar silinir.
- `POST /send` gövde `{"text","to":"owner|all","kb":"alarm|ayar|","viewer_text","edit_message_id","event":{"tur":"alindi|kacirildi|alarm","etiket":"Sabah"}}` -> `{"ok","message_id"}`

## Güvenlik notları
- LAN'da düz HTTP kullanılır. İnternete açılacaksa HTTPS (ters vekil) gerekir.
- Eşleştirme ve davet kodları: 6 karakter, 5 hatalı denemede 10 dk kilit.
- İlaç adı sunucuya gönderilmez, olaylarda sadece etiket ve tür tutulur.
