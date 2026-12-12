# RAM Tarama Raporu — MEDIBOT-PC (Lenovo 82RK)

Tarih: 12 Aralık 2026

## Genel Durum

| | |
|---|---|
| Toplam RAM | **15,73 GB** (2× 8 GB DDR4 3200 SK Hynix + Micron) |
| Boş RAM | **0,91 GB** |
| Kullanılan | **14,82 GB** (%94) |

Açılışta RAM zaten dolu geliyor: Windows kendisi ~2 GB, geri kalanı aşağıdaki uygulamalar.
En büyük sorun **tarayıcı + Java (Gradle/Kotlin) yığını**; ikisi birlikte ~6,5 GB.

## 1) Normal — kendi uygulamaların (RAM'in ~%40'ı)

| Program | Adet | RAM | Ne işe yarıyor | Not |
|---|---:|---:|---|---|
| **brave** | 25 | **4.012 MB** | Brave tarayıcı | 25 sekme/alt işlem. En büyük tüketici. Sekme kapatınca düşer. |
| **java** (Gradle) | 1 | 1.953 MB | `GradleDaemon 9.4.1` | Medimob APK derlemesinden kalma. Derleme yokken de açık duruyor. |
| **java** (Kotlin) | 1 | 548 MB | `KotlinCompileDaemon` | 2 saat boşta kalınca kendini kapatıyor. |
| **OpenCode** | 9 | 1.459 MB | Bu ajan (masaüstü + cli) | 9 alt süreç normal. |
| **opencode-cli** | 1 | 520 MB | CLI motoru | |
| **steamwebhelper** | 7 | 547 MB | Steam arayüzü | Oyuniçi arayüz. Steam kapalıysa gerek yok. |
| **explorer** | 1 | 505 MB | Windows Gezgini | Yüksek ama normal (çok sekme/klasör). |
| **msedge / webview2** | 11 | 564 MB | Edge + WebView2 | Arka planda açık kalan Edge. |
| **esrv_svc / esrv / SurSvc** | 3 | ~377 MB | **Intel System Usage Report** | Intel telemetri servisi. Gereksiz, kapatılabilir. |
| **LiveCaptions** | 1 | 373 MB | Windows canlı altyazı | Kullanmıyorsan kapat. |
| **TextInputHost** | 1 | 338 MB | Dokunmatik/emoji klavye | Normal. |
| **MsMpEng** | 1 | 323 MB | Windows Defender | Kapatılmamalı. |
| **dwm** | 1 | 253 MB | Masaüstü pencere yöneticisi | Normal. |
| **svchost** | 102 | 1.542 MB | Windows servisleri | 102 süreç normal. |
| **tailscaled** | 2 | 171 MB | Tailscale VPN | Kullanmıyorsan kapat. |
| **Cloudflare WARP / warp-svc** | 2 | 209 MB | WARP VPN | Tailscale ile birlikte iki VPN birden açık — biri gereksiz. |
| **WhatsApp.Root** | 1 | 113 MB | WhatsApp masaüstü | |
| **GooglePlayGamesServices** | 1 | 104 MB | Google Play Oyunlar | Gereksiz, kapatılabilir. |
| **SearchIndexer / SearchFilterHost** | 8 | 178 MB | Windows arama dizini | Normal. |

## 2) Şüpheli / gözden geçir — başlangıçta otomatik açılanlar

Bunlar "virüs" değil; hepsi senin makinende tanımlı otomatik başlangıçlar.
Ama isimleri ve davranışları şüpheli göründüğü için ayrı listeliyorum:

| Ad | Konum | Ne olduğu | Risk |
|---|---|---|---|
| **system31** | `HKCU\...\Run` | `python.exe` — **argümansız**, script yok | 🟠 **En şüphelisi.** Sadece Python'u açar; amacı belirsiz. Tanımıyorsan sil. |
| **JARVIS HUD** | `HKCU\...\Run` | `Jarvis_6.py` başlatıyor ama **dosya yok** (`...\deneme-pyton-proje-bilmem\Jarvis_6.py`) | 🟠 Her açılışta boşa hata üretiyor. Kaldır. |
| **ultron.bat** | Startup klasörü (`.lnk`) | `C:\Projeler\ultron\ultron.bat` → `python ultron.py` | 🟡 Senin projen. İçerik temiz (`cd /d %~dp0` + python). RAM yemiyorsa sorun yok. |
| **Pinger** | `HKCU\...\Run` | `%LOCALAPPDATA%\Programs\Pinger\pinger.exe --tray` | 🟡 İmzasız, küçük tray uygulaması. Sen kurdun mu? |
| **Fathom** | `HKCU\...\Run` | `%LOCALAPPDATA%\FathomVideo\app-1.42.6\Fathom.exe` | 🟡 Toplantı kayıt aracı. Kullanmıyorsan kaldır. |
| **BatteryHub Taskbar** | `HKCU\...\Run` | `batteryhub-taskbar.exe` | 🟡 Pil göstergesi, zararsız. |
| **Docker Desktop / Spotify / Discord / Epic / Riot / OneDrive / Edge AutoLaunch** | `HKCU\...\Run` | Bilinen uygulamalar | 🟢 Normal ama açılışı yavaşlatır. |

### Kontrol edilen ve temiz çıkanlar
- `MsMpEng` = Windows Defender (imza yok çünkü System32 korumalı) — **normal**
- `svchost`, `dwm`, `audiodg`, `WmiPrvSE`, `SearchIndexer`, `tailscaled`, `warp-svc` — imza "YOK" görünüyor çünkü Windows onları kilitliyor; **hepsi sistem bileşeni, şüpheli değil**
- `WhatsApp.Root` imza "NotSigned" → WindowsApps (mağaza) paketi, normal

## 3) Ne yapmalı (etki sırasına göre)

1. **Brave**: 25 sekme → 10'a indir. **~2 GB** kazanç.
2. **Gradle + Kotlin daemon**: derleme bitince `cd medimob; .\gradlew.bat --stop` → **~2,5 GB**.
3. **Intel SUR (esrv_svc/esrv/SurSvc)**: Hizmetler'den "Intel(R) System Usage Report" → Devre Dışı → **~377 MB**.
4. **LiveCaptions**: Ayarlar → Erişilebilirlik → Canlı altyazı → kapat → **~370 MB**.
5. **İki VPN'den birini kapat** (Tailscale veya Cloudflare WARP) → **~170 MB**.
6. **system31** ve **JARVIS HUD** kayıtlarını `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` altından sil.
7. **Steam**'i arka planda kapat → **~620 MB**.
8. **GooglePlayGamesServices** kapat → **~104 MB**.

Toplam potansiyel kazanç: **~6,4 GB** → boş RAM ~7 GB'a çıkar.

## 4) Otomatik yapılabilecekler (izin verirsen)

- `gradlew --stop` + Gradle/Kotlin daemon kapatma → hemen ~2,5 GB
- Intel SUR servisini devre dışı bırakma (yönetici gerekir)
- `system31` ve `JARVIS HUD` Run kayıtlarını silme (yönetici gerekir)
- Brave sekmelerine dokunmam (senin işin)

## 5) Uygulanan temizlik (12 Aralık 2026, 22:5x)

| Grup | Süreç | Kazanç | Kalıcı mı? |
|---|---:|---:|---|
| Java daemon (Gradle + Kotlin) | 2 | **2.459 MB** | ✅ Evet (derleme başlayınca geri gelir) |
| Steam + steamwebhelper | 9 | **644 MB** | ✅ Evet (Steam'i sen açmadıkça) |
| Edge tarayıcı penceresi | 11 | **596 MB** | ✅ Evet |
| Intel telemetri (esrv_svc, SurSvc) | 3 | 415 MB | ⚠️ Servis kendini geri açar — kalıcı kapatmak için yönetici gerekir |
| Windows SearchHost + WebView2 | 7 | 385 MB | ⚠️ Windows geri açar |
| LiveCaptions | 0 | — | Zaten kapalıydı |

**Sonuç: boş RAM 1,08 GB → 5,49 GB (+4,4 GB).**

Kalıcı kapatma (yönetici PowerShell):
```
sc.exe config ESRV_SVC_QUEENCREEK start= disabled
sc.exe stop ESRV_SVC_QUEENCREEK
```

## 6) İkinci tur (istenen sonlandırmalar)

| Hedef | Durum |
|---|---|
| Java / Gradle / Kotlin daemon | ✅ Yok — tekrar açılmadı |
| Steam + steamwebhelper | ✅ Yok |
| Edge tarayıcı (msedge) | ✅ Yok |
| LiveCaptions | ✅ Kapalı |
| Edge WebView2 + SearchHost | 🔁 Kapatıldı, **Windows geri açıyor** (arama/widget servisi) |
| Intel SUR (esrv_svc + SurSvc, ~350 MB) | ❌ **Yönetici olmadan kapatılamıyor** (Erişim engellendi) |

Durum: **dolu ~10,4 GB / boş ~5,3 GB**. Kalan büyük kalemler: Brave (8 sekme, ~1,8 GB), svchost (~1,4 GB), OpenCode (~1,7 GB), Windows korumalı servisler.

Intel SUR'u kalıcı kapatmak için **yönetici PowerShell**'de:
```powershell
sc.exe config ESRV_SVC_QUEENCREEK start= disabled
sc.exe stop ESRV_SVC_QUEENCREEK
```
Bu ~350 MB'ı kalıcı olarak kazandırır; Edge WebView2/SearchHost ise Windows'un parçası olduğu için her seferinde geri gelir, kapatılması önerilmez.
