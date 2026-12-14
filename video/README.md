# MediBot tanıtım filmleri (Remotion)

Bu klasör, `cikti_videolar/` altındaki tanıtım filmlerini üreten
Remotion projesidir. Video dosyaları elle kesilmiş bir kayıt değil;
her kare React bileşenlerinden render edilir. Ekran görüntüleri de
uygulamanın Compose ölçüleriyle piksel-piksel eşleşen HTML/CSS
mockup'larından üretilir.

## Filmler

| # | Kompozisyon | Yapı | Süre | Çözünürlük |
|---|---|---|---|---|
| 1 | `Promo-Vertical` / `Promo-Horizontal` | Sinematik ürün tanıtımı, koyu tema | 16,9 sn | 1080×1920 / 1920×1080 |
| 2 | `Demo-Vertical` / `Demo-Horizontal` | Kurulum + alarm akışı, açık tema | 29,5 sn | 1080×1920 / 1920×1080 |
| 3 | `Flow-Vertical` / `Flow-Horizontal` | Veri zinciri, kinetik tipografi | 28,5 sn | 1080×1920 / 1920×1080 |
| 4 | `Build-Vertical` / `Build-Horizontal` | Donanım anatomisi, makro | 23,5 sn | 1080×1920 / 1920×1080 |
| 5 | `Day-Vertical` / `Day-Horizontal` | Doz günlüğü, gün zaman çizelgesi | 23,5 sn | 1080×1920 / 1920×1080 |

Hepsi **60 fps**. Tümü `cikti_videolar/` altına `.mp4` olarak yazılır.

## Kaynaklar

- `src/Root.tsx` — 10 kompozisyon, kare sayıları, 60 fps
- `src/FilmPromo.tsx` — film 1
- `src/FilmDemo.tsx` — film 2
- `src/FilmFlow.tsx` — film 3
- `src/FilmBuild.tsx` — film 4
- `src/FilmDay.tsx` — film 5
- `src/Box.tsx` — kodla çizilmiş 3/4 perspektif MediBot kutusu
- `src/Phone.tsx` — telefon çerçevesi ve palet
- `src/ui.tsx` — `Icon`, `Fade`, `Glow`, `Grain`, `Vignette`, tipografi
- `src/Fonts.tsx` — yerel Sora + IBM Plex Mono (`public/fonts/*.woff2`)

Emoji yok: her simge `ui.tsx` içindeki SVG `Icon` bileşeninden gelir.
Böylece render makinesinde font/emoji sorunu çıkmaz.

## Ekran görüntüleri

`public/screens/*.png` dosyaları `screens/screens.html` içindeki
mockup'lardan üretilir. Uygulamada bir ekran değişince önce HTML
mockup'ı, sonra görüntüler yenilenir:

```bash
node tools/screens.cjs
```

Bu komut 360×800 CSS pikselini 2× ölçekle (720×1600) kaydeder.
`device.png` eşleşmiş cihazı gösterir: kutunun çevrimiçi/çevrimdışı
durumu, Telegram bağlantısı ve "zaten bağlı" kartı. Bağlanma kodu
kartı yalnızca eşleşmemiş cihazda görünür.

## Render

```bash
npx remotion render Promo-Vertical    ../cikti_videolar/Promo-Vertical.mp4 --log=error --concurrency=6
npx remotion render Promo-Horizontal  ../cikti_videolar/Promo-Horizontal.mp4 --log=error --concurrency=6
npx remotion render Demo-Vertical     ../cikti_videolar/Demo-Vertical.mp4 --log=error --concurrency=6
npx remotion render Demo-Horizontal   ../cikti_videolar/Demo-Horizontal.mp4 --log=error --concurrency=6
npx remotion render Flow-Vertical     ../cikti_videolar/Flow-Vertical.mp4 --log=error --concurrency=6
npx remotion render Flow-Horizontal   ../cikti_videolar/Flow-Horizontal.mp4 --log=error --concurrency=6
npx remotion render Build-Vertical    ../cikti_videolar/Build-Vertical.mp4 --log=error --concurrency=6
npx remotion render Build-Horizontal  ../cikti_videolar/Build-Horizontal.mp4 --log=error --concurrency=6
npx remotion render Day-Vertical      ../cikti_videolar/Day-Vertical.mp4 --log=error --concurrency=6
npx remotion render Day-Horizontal    ../cikti_videolar/Day-Horizontal.mp4 --log=error --concurrency=6
```

Tek kare kontrolü:

```bash
npx remotion still Day-Vertical out/deneme.png --frame=470 --log=error
```

## Doğrulama

```bash
ffprobe -v error -select_streams v:0 ^
  -show_entries stream=width,height,r_frame_rate,nb_frames ^
  -show_entries format=duration -of json Day-Vertical.mp4
```

Beklenen: `r_frame_rate = 60/1`, süre 15–30 sn aralığında.

## Araçlar

| Dosya | İş |
|---|---|
| `tools/screens.cjs` | Ekran mockup'larını PNG'ye çevirir |
| `tools/shot.cjs` | Site sayfasının ekran görüntüsü + taşma ölçümü |
| `tools/overflow.cjs` | Yatay taşma raporu |

`puppeteer-core` sistemdeki Chrome'u kullanır; indirilmiş tarayıcı
gerektirmez.
