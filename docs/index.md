# docs/index.html — Tanıtım sayfası

MediBot'un ana tanıtım sayfası. Amaç: projeyi hiç bilmeyen birine
30 saniyede ne olduğunu anlatmak, sonra merak edeni teknik sayfalara
yönlendirmek.

## İçerik akışı

1. **Hero** — "İlacını asla kaçırma". Kutu, telefon ve sunucunun aynı
   akışta olduğunu gösteren 3D sahne (`assets/js/scene.js`, three.js).
2. **Sorun / çözüm** — unutulan doz, boş stok, kapalı kutu senaryoları.
3. **Nasıl çalışır** — kurulum, alarm, "Aldım" akışı, Telegram.
4. **Uygulama ekranları** — `assets/img/app-1…5.png` gerçek Compose
   ekranlarının görüntüleri.
5. **Hata kayıtları / üretim künyesi** — gerçek sayılarla.
6. **Altbilgi** — Telegram botu (@MediBot56_bot), GitHub (YakupAkn),
   site içi bağlantılar.

## Teknik notlar

- Hiçbir varlık CDN'den gelmez: fontlar `assets/css/fonts.css` içinde
  yerel `woff2` olarak tanımlı (Sora 300–800, IBM Plex Mono 400/500/600,
  latin + latin-ext). `three.module.js` ve `chart.umd.min.js` `vendor/`
  altında.
- `prefers-reduced-motion` açıksa 3D sahne ve kaydırma animasyonları
  kapanır; sayfa statik olarak okunabilir kalır.
- Mobilde (≤ 900 px) sahneler sadeleşir, metin tek kolona iner.

## İlgili sayfalar

- `diagram.html` — sistem akışı ve senaryo oynatıcı
- `technical.html` — pin şemaları, uç noktalar, sorun giderme
