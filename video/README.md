# MediBot tanıtım filmleri (Remotion)

Bu klasör, `cikti_videolar/` altındaki tanıtım filmlerini üreten
Remotion projesidir. Video dosyaları elle kesilmiş bir kayıt değil;
her kare React bileşenlerinden render edilir. Ekran görüntüleri de
uygulamanın Compose ölçüleriyle piksel-piksel eşleşen HTML/CSS
mockup'larından üretilir.

## Filmler

İki film var; ikisi de **yalnızca yatay (1920×1080)**, **60 fps** ve
hızlı ritimli (ortalama sahne 0,6–1,5 sn).

| # | Kompozisyon | Yapı | Süre | Çözünürlük |
|---|---|---|---|---|
| 1 | `Akis` | Veri zinciri: telefon → sunucu → kutu → Telegram, koyu tema | 14,5 sn | 1920×1080 |
| 2 | `Urun` | Donanım + uygulama turu, grafit + amber, açık ekranlar | 16,9 sn | 1920×1080 |

Tümü `cikti_videolar/` altına `.mp4` olarak yazılır:

- `cikti_videolar/Akis.mp4`
- `cikti_videolar/Urun.mp4`

## Kaynaklar

- `src/Root.tsx` — iki kompozisyon, kare sayıları, 60 fps
- `src/FilmFlow2.tsx` — film 1 (`Akis`)
- `src/FilmProduct.tsx` — film 2 (`Urun`)
- `src/motion.tsx` — hız kiti: `Whip`, `Punch`, `Slam`, `Ticker`,
  `Streaks`, `MovingGrid`, `Marquee`, `TypeOn`, `packetAt`
- `src/Box.tsx` — kodla çizilmiş 3/4 perspektif MediBot kutusu
  (`variant="dark"`, `screenMood` ile LCD rengi)
- `src/Phone.tsx` — telefon çerçevesi, palet, `zoom`/`pan` kadrajı
- `src/ui.tsx` — `Icon`, `Fade`, `Glow`, `Grain`, `Vignette`, tipografi
- `src/Fonts.tsx` — yerel Sora + IBM Plex Mono (`public/fonts/*.woff2`)

Emoji yok: her simge `ui.tsx` içindeki SVG `Icon` bileşeninden gelir.
Böylece render makinesinde font/emoji sorunu çıkmaz.

Eski beş film (`FilmPromo`, `FilmDemo`, `FilmFlow`, `FilmBuild`,
`FilmDay`) kaynak olarak duruyor ama artık `Root.tsx`'e bağlı değil.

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
npx remotion render Akis ../cikti_videolar/Akis.mp4 --log=error --concurrency=6
npx remotion render Urun ../cikti_videolar/Urun.mp4 --log=error --concurrency=6
```

Tek kare kontrolü:

```bash
npx remotion still Akis out/deneme.png --frame=430 --log=error
npx remotion still Urun out/deneme.png --frame=600 --log=error
```

Kare tabakası (ritim kontrolü):

```bash
ffmpeg -y -v error -i ../cikti_videolar/Akis.mp4 -vf "select='not(mod(n\,10))',scale=200:-1,tile=9x12" -frames:v 1 out/tarama.png
```

Siyah/boş kare taraması:

```bash
ffmpeg -v error -i ../cikti_videolar/Akis.mp4 -vf "blackdetect=d=0.03:pic_th=0.90:pix_th=0.05" -f null -
```

## Doğrulama

```bash
ffprobe -v error -select_streams v:0 ^
  -show_entries stream=width,height,r_frame_rate,nb_frames ^
  -show_entries format=duration -of json Akis.mp4
```

Beklenen: `1920x1080`, `r_frame_rate = 60/1`, süre 14–17 sn,
`blackdetect` çıktısı boş.

## Araçlar

| Dosya | İş |
|---|---|
| `tools/screens.cjs` | Ekran mockup'larını PNG'ye çevirir |
| `tools/shot.cjs` | Site sayfasının ekran görüntüsü + taşma ölçümü |
| `tools/overflow.cjs` | Yatay taşma raporu |

`puppeteer-core` sistemdeki Chrome'u kullanır; indirilmiş tarayıcı
gerektirmez.
