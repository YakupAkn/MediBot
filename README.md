# MediBot (ESP32 İlaç Hatırlatıcı & Sunucusu)

MediBot; ESP32 (Deneyap Kart 1A v2 & ESP32 DevKit) tabanlı akıllı ilaç hatırlatıcı donanımı, Python tabanlı merkezi sunucu ve Android BLE provisioning (kurulum) uygulamasından oluşan sistemdir.

---

## 📱 Android Uygulaması (`medimob/`)

Android uygulaması Jetpack Compose ve `espressif/esp-idf-provisioning-android` kütüphanesi ile geliştirilmiş, Türkçe arayüzlü **kurulum + ilaç listesi + telefon alarmı** uygulamasıdır. Android projesinin tamamı `medimob/` klasöründedir.

### Özellikler & Akış:
1. **İzinler**: BLE Scan, BLE Connect ve Konum izinlerini talep eder; reddedilirse uygulama ayarlarına yönlendirir.
2. **Cihaz Tarama**: Çevredeki `PROV_` ön ekli MediBot BLE cihazlarını sinyal gücüne göre sıralar.
3. **PoP (Proof of Possession) Girişi**: Cihazın seri logunda yazan 8 haneli PoP kodunu alır (Security 1).
4. **Wi-Fi Seçimi**: ESP32'nin gördüğü ağları listeler; liste alınamazsa hata nedenini gösterir, zaman aşımında kilitlenmez, otomatik bir kez yeniden dener. Manuel SSID girişi her zaman açıktır. ESP32 yalnızca 2,4 GHz ağları görür.
5. **Sunucu Bilgileri**: Adres **sorulmaz**. Uygulama telefonla aynı Wi-Fi'daki `server.py` sunucusunu otomatik bulur (`/health` taraması); bulamazsa "Adresi Elle Gir" ile tek seferlik yedek giriş sunar. Kayıt anahtarı projeyle hazır gelir; panel şifresi ayrıca tanımlanabilir.
6. **Güvenli Gönderim**:
   - `custom-config` özel provisioning endpoint'i üzerinden JSON formatında sunucu adresi ve `REG_KEY` gönderilir.
   - Wi-Fi erişim bilgileri cihaza aktarılır.
   - Yanlış PoP, yanlış Wi-Fi şifresi, BLE kopması, sunucuya ulaşılamaması ve zaman aşımı ayrı ayrı, anlaşılır Türkçe mesajlarla bildirilir.
   - **Güvenlik**: Wi-Fi şifresi ve `REG_KEY` telefon belleğinde saklanmaz ve loglanmaz.
7. **Tamamlama**: Kurulum sonrası cihazın **eşleştirme kodu** sunucudan okunup ekranda gösterilir (LCD gerekmez) — kopyala düğmesi ve Telegram kısayolu ile. `İlaçlarım` düğmesi doğrudan listeye geçer.
8. **İlaçlarım**: Sunucu adresi/şifre sorulmadan ilaçlar, stok, tahmini bitiş ve son alım bilgisi gösterilir. Stok azalan ilaçlar kırmızı vurgulanır; her ilaç için tek dokunuşla alarm kurulur.
9. **Alarmlar**: Üçüncü alt sekme. Telefonun kendi `AlarmManager` altyapısıyla çalışır; **internet, sunucu veya MediBot cihazı gerekmez**. Saat, etiket, tekrar günleri (her gün / hafta içi / hafta sonu / tek tek günler), ses, titreşim ve erteleme süresi ayarlanır. Alarm zamanı gelince tam ekran uyarı açılır; bildirimden **Aldım / Ertele / Kapat** seçilebilir. Yeniden başlatma ve saat dilimi değişiminde alarmlar otomatik geri kurulur.

> **LCD yoksa**: Bağlanma kodu aynı zamanda seri portta (115200 baud) `BAGLAN KODU: XXX-XXX` olarak yazılır ve eşleşene kadar 45 saniyede bir tekrarlanır.

### Bildirim izinleri
- Android 13+ için **Bildirim izni**, Android 12+ için **Kesin alarm izni** (`SCHEDULE_EXACT_ALARM`) gerekir. İzin yoksa Alarmlar sekmesinde uyarı kartı ve doğrudan ayar kısayolu gösterilir; izin verilmese bile alarm yaklaşık saatte çalar.

### APK Derleme:
```bash
cd medimob
./gradlew app:assembleDebug
```
Derlenen APK dosyası `medimob/app/build/outputs/apk/debug/app-debug.apk` konumunda oluşturulur. Birim testleri: `./gradlew app:testDebugUnitTest`.


---

## ⚡ ESP32 Firmware (`medibot/medibot.ino`)

### Desteklenen Kartlar:
- **Deneyap Kart 1A v2** (Deneyap Paket 2.1.1)
- **ESP32 DevKit** (Arduino ESP32 core 2.0.18)

### Kurulum (Provisioning) Modu:
- **Tetiklenme**: Kayıtlı/çalışan Wi-Fi yoksa otomatik olarak veya **BOOT butonuna (`PIN_BTN` / GPIO 0) 3 saniye uzun basıldığında** başlatılır.
- **PoP Üretimi**: Cihaza özel 8 haneli rastgele alphanumeric PoP kodu üretilip NVS (`ilac` namespace) alanına kaydedilir ve LCD ekranında gösterilir (`PoP: A3K9M2P7`).
- **Sunucu & Reg Key Saklama**: Gelen `server_url` ve `reg_key` NVS'deki `ilac` namespace'ine kaydedilir. Eğer sunucu URL'si değişirse eski cihaz anahtarı (`dkey`) NVS'ten otomatik olarak silinir.
- **🚨 EN ÖNEMLİSİ: Alarm Önceliği**: Kurulum modundayken ilaç saati gelirse alarmlar kesinlikle aksamaz! LCD ekranda `ILAC ZAMANI!` mesajı belirir, buzzer ve LED alarmları aktifleşir. Alarm bittiğinde LCD kurulum bilgilerine geri döner.
- **BLE Bellek Yönetimi**: Provisioning başarıyla tamamlandığında `WiFiProv.end()` ve `btStop()` çağrılarak BLE belleği (BT/BLE RAM) serbest bırakılır, cihazın heap hafızası optimize edilir.
- **Partition Tablosu Notu**: BLE ve Wi-Fi stack'leri aynı anda çalıştığı için varsayılan partition tablosu yerine Arduino IDE'de **Huge APP (3MB No OTA / 1MB SPIFFS)** veya **Minimal SPIFFS (Large APPS)** seçilmesi önerilir.

---

## 🐍 MediBot Sunucusu (`server.py`)

Telegram botu ile ESP32 cihazlar arasındaki köprü. Veritabanı (SQLite) bu bilgisayarda `medibot.db` dosyasında durur.

### Kurulum
1. Python 3.10+ kur, sonra: `pip install -r requirements.txt`
2. `config.example.json` dosyasını `config.json` olarak kopyala ve doldur:
   - `bot_token`: BotFather'dan aldığın token
   - `admin_id`: senin sohbet ID'n (değişmez, yönetici sensin)
   - `reg_key`: cihazların kayıt olurken kullanacağı gizli anahtar (ESP32 ve Android uygulamasında aynısı kullanılır)
   - `panel_pass`: panel (`/`), `/devices`, `/logs`, `/commands` ve `/meds` uçları için şifre. Boş bırakılırsa `reg_key` kullanılır.
3. Çalıştır: `python server.py` (ekranda ESP32 için sunucu adresi yazar, örn. `http://192.168.1.20:8000`)

### İlaç ve stok yönetimi (`ilac.py`)
Telegram'dan ilaç kaydı ve stok takibi:
- `/ekle` — adım adım ilaç ekle (ad, öncelik, reçete, stok, doz, günlük kullanım) veya alarm kur
- `/ilaclar` — kayıtlı ilaçlar, stok ve tahmini bitiş tarihi
- `/stok 1 30` — 1 numaralı ilacın stoğunu 30 yap
- `/ilacsil 1` — 1 numaralı ilacı sil
- Stok azalınca ve cihaz 5 dakika çevrimdışı kalınca otomatik Telegram uyarısı gider; yüksek öncelikli ilaç kaçırılırsa yakınlara da bildirilir.

Android uygulamasında **İlaçlarım** ekranı aynı listeyi `GET /meds?device_id=MB-...` üzerinden, yalnızca kendi cihazının kayıtlarını gösterir (panel şifresi ile). `device_id` verilmezse panel uyumluluğu için tüm kayıtlar döner.

---

## 🧪 Manuel Test Kontrol Listesi (Manual Test Checklist)

### 1. İlk Açılış & BLE Provisioning Testi
- [ ] Cihazda Wi-Fi bilgisi yokken açın. LCD'de `PROV: MB-XXXX` ve `PoP: XXXXXXXX` göründüğünü doğrulayın.
- [ ] Android uygulamasını açın, izinleri verin ve taramayı başlatın.
- [ ] `PROV_MB-XXXX` cihazını seçin, LCD'deki PoP kodunu girin.
- [ ] Wi-Fi listesinden ağınızı seçip şifrenizi ve sunucu URL/RegKey bilgilerinizi girin.
- [ ] Kurulum tamamlandığında BLE belleğinin serbest bırakıldığını ve LCD'de `BAGLAN KODU` çıktığını doğrulayın.

### 2. Hata Durumu & Güvenlik Testleri
- [ ] **Yanlış PoP**: Rastgele bir PoP girdiğinizde uygulamanın "Hatalı Proof of Possession (PoP)" uyarısı verdiğini doğrulayın.
- [ ] **Yanlış Wi-Fi Şifresi**: Yanlış şifre girildiğinde "Wi-Fi şifresi veya ağ bilgisi hatalı" uyarısı alındığını kontrol edin.
- [ ] **Mevcut Buton & Uzun Basma**: Çalışan cihazda BOOT butonuna 3 saniye uzun basıldığında cihazın kurulum moduna geçtiğini doğrulayın.

### 3. Alarm Önceliği Testi
- [ ] Cihaz kurulum modundayken (BLE açık, telefon bağlıyken) bir ilacın saatini getirin.
- [ ] LCD'nin derhal `ILAC ZAMANI!` moduna geçtiğini, buzzer ve LED'lerin aktifleştiğini doğrulayın.

### 4. Sunucu Değişikliği Testi
- [ ] Farklı bir `server_url` ile provisioning yaptığınızda NVS'deki eski `dkey` değerinin silindiğini ve cihazın yeni sunucuya yeniden kaydolduğunu doğrulayın.

### 5. Telefon Alarmı Testi (MediBot cihazı gerekmez)
- [ ] **Alarmlar** sekmesinde bildirim ve kesin alarm izinlerini verin.
- [ ] Yeni alarm ekleyin: etiket, saat, tekrar günleri, ses/titreşim ve erteleme süresi.
- [ ] Alarm kartındaki ▶ düğmesine basın; ~15 saniye içinde tam ekran `İLAÇ ZAMANI` ekranının açıldığını doğrulayın.
- [ ] **Aldım** bildirimi kapatıyor mu, **Ertele** seçilen süre sonra yeniden çalıyor mu kontrol edin.
- [ ] Telefonu yeniden başlatın; alarmın yeniden zamanlandığını (kartta "Sonraki: …") doğrulayın.
- [ ] Uçak modunda / internet yokken alarmın yine de çaldığını doğrulayın.

---

## 📝 Açıklama & Beyan
- **Derleme**: Android APK (`cd medimob && ./gradlew app:assembleDebug`) bağımlılıkları ve kod yapısı tamamen sorunsuz derlenmiştir.
- **Fiziksel Cihaz Testi**: Donanım ve Bluetooth bağlantıları simülasyon/kod analizi ile hazırlanmış olup gerçek donanım kartları üzerinde manuel test listesine göre denenmesi önerilir.
