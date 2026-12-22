# MediBot · docs

Tanıtım sitesi ve teknik dokümantasyon. Tamamı statik; sunucu tarafı
gerekmez.

| Dosya | Ne anlatır | Açıklama |
|---|---|---|
| `index.html` | Ürün tanıtımı, 3D sahne, uygulama ekranları | [index.md](index.md) |
| `diagram.html` | Sistem mimarisi + 5 senaryolu akış oynatıcı | [diagram.md](diagram.md) |
| `technical.html` | Pin şemaları, uç noktalar, sorun giderme | [technical.md](technical.md) |

## Çalıştırma

```bash
cd C:\Projeler\MediBot\docs
python -m http.server 8080
```

Tarayıcı: <http://127.0.0.1:8080/>

## Varlıklar

- `assets/css/style.css` — ana stil
- `assets/css/fonts.css` — yerel `@font-face` tanımları
- `assets/fonts/` — Sora + IBM Plex Mono `woff2` (latin, latin-ext)
- `assets/img/app-*.png` — gerçek uygulama ekranları
- `assets/video/` — iki tanıtım filmi (`akis.mp4`, `urun.mp4`, sesli sürüm) ve kapak görselleri; sitede özel HTML5 oynatıcıyla oynatılır
- `assets/js/scene.js` — three.js sahnesi
- `vendor/` — three.js ve Chart.js (CDN yok)

## Eski sürümler

Dört önceki site sürümü `backups/v0…v3` altında durur ve
`backups/compare.html` sayfasında yan yana görüntülenir. `backups/`
`.gitignore` içindedir; yalnız yerelde saklanır.
