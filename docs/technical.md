# docs/technical.html — Teknik şema ve bağlantı noktaları

Donanımı lehimleyecek ya da sunucuyu ayağa kaldıracak kişi için
referans sayfası. Altı bölüm:

1. **Sistem mimarisi** — telefon, ESP32, sunucu, Telegram; oklar
   gerçek istek yönünü gösterir. Telefon sunucuya doğrudan bağlanır.
2. **Veri akışı** — kurulum (provisioning) ve alarm dizileri adım adım.
3. **Pin bağlantı şeması** — ESP32 DevKit (aktif yapılandırma,
   `BOARD_ESP32_DEVKIT`) ve Deneyap Kart 1A v2 (`BOARD_DENEYAP_1A_V2`)
   için ayrı çizimler. LCD I2C 0x27 (SDA 21 / SCL 22), buzzer GPIO 27,
   LDR kapak sensörü, BOOT butonu.
4. **Bağlantı noktaları ve adresler** — API `:8000`, site `:8080`,
   dashboard `:8000/`, Basic Auth `admin`.
5. **Sunucu API uç noktaları** — `/health`, `/register`, `/poll`,
   `/send`, `/meds`, `/device_status`, `/taken`, `/baglan` tabloları;
   hangi anahtarı (`X-Reg-Key`, `X-Panel-Key`) istediği yazılı.
6. **Sorun giderme** — "sunucuya ulaşılamıyor", 401/422 ayrımı,
   cihaz çevrimdışı eşiği (25 sn), yanlış PoP.

## Bu turda düzeltilenler

- **Taşma:** tablolar `.tablewrap` içine alındı, yatay kaydırma
  kapsayıcıya hapsedildi; `body`/`html` `overflow-x:hidden`. 390 px'de
  belge genişliği artık tam 390 px.
- **Kart genişliği:** `.grid2 > *` ve `.card` için `min-width:0`
  eklendi; grid çocukları küçülemediği için kartlar taşıyordu.
- **Mobil başlık:** üst menü 860 px altında satır kırıyor, nav yatay
  kaydırılıyor.
- **Fontlar:** `assets/css/fonts.css` ile yerel; Google Fonts bağlantısı
  kaldırıldı.

## Doğrulama

```
node video/tools/shot.cjs "http://127.0.0.1:8080/technical.html" 390 900 out.png
```

Çıktıda `scrollW == vw == 390` ve `overflowCount` yalnızca
`.tablewrap` içindeki tablo satırlarını gösterir (kapsayıcı kaydırır,
sayfa taşmaz).
