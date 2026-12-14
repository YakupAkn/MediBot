# docs/diagram.html — Sistem akışı

Tek bir soruya cevap verir: **bir alarm çaldığında hangi mesaj nereden
nereye gider?** Sayfa, beş düğümlü bir mimari şeması ve bu şemayı adım
adım canlandıran bir senaryo oynatıcıdan oluşur.

## Düğümler

| Düğüm | Ne yapar |
|---|---|
| Telefon (uygulama) | Alarmı kurar, "Aldım / Ertele" gönderir, ilaç listesini çeker |
| Telegram Bot API | Bildirim ve `/aldim`, `/baglan`, `/liste` komutları |
| `server.py` (FastAPI) | Kayıt, eşleştirme, ilaç listesi, komut kuyruğu |
| ESP32 | 15 sn'de bir `/poll`, alarm olayını `/send` ile bildirir |
| Buzzer + LCD | Sesi ve 16×2 ekranı sürer (GPIO 27 · I2C 0x27) |

## Bağlantılar (önemli düzeltme)

Telefon **sunucuya doğrudan** bağlanır — Telegram üzerinden dolaylı
değil:

- `GET /meds?device_id=…` — ilaç, stok, kalan gün (`X-Panel-Key`)
- `GET /device_status?device_id=…` — `online`, `paired`, `code`, `fw`
- `POST /taken` — "Aldım"/"Ertele"; sunucu cihaz kuyruğuna `/aldim`
  veya `/ertele` yazar

Telegram ise ayrı bir yol olarak durur: bot API üzerinden bildirim
gönderir, kullanıcı komutlarını alır. Telefon alarmları bu zincirden
**bağımsızdır** — kutu ve sunucu kapalıyken de çalar.

Şemadaki iki yatay hat bunu gösterir:

- `HTTP doğrudan · /meds · /device_status · /taken` (turkuaz, düz)
- `BLE · PoP + Wi-Fi` (kesikli, yalnız ilk kurulumda)

## Senaryolar

Sağ paneldeki 5 düğme akışı canlandırır: alarm → "Aldım", ilk kurulum
(BLE + Wi-Fi), `/liste` komutu, cihaz çevrimdışı, İlaçlarım ekranı.
Her adımda ilgili tel parlar ve alttaki adım metni güncellenir; sayfa
kaymaz (senaryo oynatımı `scrollIntoView` kullanmaz).

## Teknik notlar

- Şema saf SVG; harici grafik kütüphanesi yok.
- Renkler: turkuaz `#3ff0c4` istek yolu, indigo `#7b93ff` Telegram
  yolu, amber `#ffb56b` BLE/kurulum.
- Mobilde (≤ 860 px) şema yatay kaydırılır, senaryo paneli alta iner.
