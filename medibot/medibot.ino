/*
  MediBot:
  merhaba dostum, demek kodu okumaya geldin, hoş geldin gel otur şöyle, bu sefer neler değişti anlatayım sana
  Surum: v2.1.20
  ---------------------------------------------------------------------------
  ESP32 Arduino core 3.3.12 (IDF 5.x) uyumlu. BLE provisioning API'si 3.x'e gore guncellendi.
  ONEMLI: BLE provisioning kodu buyuk oldugu icin Arduino IDE'de
  Tools > Partition Scheme > "Huge APP (3MB No OTA/1MB SPIFFS)" secilmeli,
  yoksa "Sketch too big" hatasi alinir.
  ---------------------------------------------------------------------------
  iki kart destekliyoruz:
    - Deneyap Kart 1A v2
    - ESP32 DevKit (30/38 pin, WROOM-32)

  bunları indirmezsen muhtemelen çalışmaz, ben indirdiğim için bilmiyorum :/
    - ArduinoJson (v6 veya v7, ikisinde de derlenir)
    - LiquidCrystal I2C (Frank de Brabander)
  UniversalTelegramBot artık YOK dostum, kütüphane yöneticisinden kaldırabilirsin bile, gözümüz arkada kalmasın
  HTTPClient zaten ESP32 ile beraber geliyor, onun için bir şey indirmene gerek yok

  knki tek yapman gereken istediğin kartı yorum satırından çıkarmak. iki kart ile kullanmaya çalışırsan program patlamasın diye hata kontrolü ekledim


  NASIL ÇALIŞIYOR? (v2 ile her şey değişti, dikkatli oku)
  -------------------------------------------
  eskiden cihaz direkt telegram ile konuşuyordu. artık konuşmuyor
  bilgisayarda server.py çalışıyor, cihaz onunla konuşuyor, o da telegram ile konuşuyor.
  neden mi? tek bir bot ile birsürü insan kendi cihazını kullanabilsin diye. (jüri *ben yeni aldım nasıl kuracağım* derse cevabımız hazır)

  kurulum, adım adım:
    1) bilgisayarda server.py'yi çalıştır (config.json'a bot token, admin_id, reg_key yazmayı unutma)
    2) secrets.h dosyasına SERVER_URL ve REG_KEY'i yaz (secrets.example.h diye örnek koydum, ona bak)
    3) kodu yükle. cihaz açılınca sunucuya kayıt olur ve LCD'de BAGLAN KODU çıkar (ABC-123 gibi)
    4) telegramda botuna  /baglan ABC-123  yaz. bitti! cihaz artık senin :)


  BAGLANTILAR
  -------------------------------------------
  Deneyap Kart 1A v2:
    LDR:     bir ucu 3.3V, diger ucu A0 ve A0'dan 10k direnc ile GND
    Mavi LED: D0   (330 ohm ile)
    Kirmizi LED: D1 (330 ohm ile)
    Buzzer (+): D4, (-): GND  (aktif buzzer)
    LCD I2C: SDA/SCL (kartin I2C pinleri), 3.3V/5V, GND

  ESP32 DevKit(bu kendim için evde tamamiyle -lcd ekran hariç- tüm donanımı kurdum ve test ettim harika çalışıyor):
    LDR:     bir ucu 3.3V, diger ucu GPIO34 ve GPIO34'ten 10k direnc ile GND
    Mavi LED: GPIO25 (330 ohm ile)
    Kirmizi LED: GPIO26 (330 ohm ile)
    Buzzer (+): GPIO27, (-): GND
    LCD I2C: SDA=GPIO21, SCL=GPIO22

  NOT: Wi-Fi ve sunucu bilgileri secrets.h dosyasinda tutulur. o dosyayı kimseyle paylaşma, github'a da atma!

  SURUM NOTLARI 2.1.21
  2.1.21: BLE kurulum artik SECURITY_1 (PoP dogrulamali) modda baslatiliyor.
  Onceden core varsayilani SECURITY_0'a dustugu icin yanlis PoP kodu da kabul
  ediliyordu; artik PoP yanlissa uygulama oturum acamiyor.
  SURUM NOTLARI 2.1.19
  2.1.19: Kurulum moduna girerken provisioning durumu sifirlaniyor (reset_provisioned=true).
  Boylece daha once kurulmus cihaz da BLE ile yeniden gorunur hale geliyor.
  SURUM NOTLARI 2.1.18
  2.1.18: ESP32 Arduino core 3.3.12 uyumu. WiFiProv/WiFiProvisioning API degisiklikleri
  (endProvision, NETWORK_PROV_*, protocomm session_id, custom endpoint kaydi) duzeltildi.
  SURUM NOTLARI 2.1.17
  1.x dönemi cihazın telegram ile direkt konuştuğu dönemdi (1.2 --> 1.3 --> 1.4 --> 1.4.2 --> 1.4.3 --> küçük kısımlar için çift hane).
  2.0 sunucu dönemi başladı, 2.1 ile kuyruk ve yeniden deneme geldi, .17 de aradaki bin tane hata düzeltmesi :D
  -------------------
  - cihaz artık bilgisayardaki sunucu ile konuşuyor (telegram direkt yok)
  - ilk açılışta sunucuya kayıt oluyor, ekranda BAGLAN KODU çıkıyor, telegramdan /baglan KOD yazınca eşleşiyor
  - komutlar sunucudan çekiliyor (/poll), cevaplar sunucuya gidiyor (/send)
  - sunucu kapalıysa bile alarm çalar! gidemeyen mesajlar 8'lik bir kuyrukta bekler, sunucu gelince gider (30 dk geçerse atıyorum)
  - sunucu yoksa sorma sıklığı yavaşlıyor (2 sn --> 15 sn) ki LED ve buzzer takılmasın
  - /bugun artık yazıyla gösteriyor (emojileri kaldırınca boş kalıyordu, düzelttim)
  - yeni komutlar (sunucu halleder): /baglan /ayril /davet /izle /yakinlar /rapor
  - alınan ve kaçırılan dozlar sunucuya kaydediliyor, /rapor ile son 7 günün uyumunu görebiliyorsun
  - cihaz kimliği mac adresinden çıkıyor (MB-XXXXXXXXXXXX), anahtar NVS'te saklı, elektrik gitse de kaybolmaz
*/

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <LiquidCrystal_I2C.h>
#include <Preferences.h>
#include <Wire.h>
#include <time.h>
#include <WiFiProv.h>
#include <network_provisioning/manager.h>
#include <esp_wifi.h>
#include <esp_bt.h>
#include <esp_coexist.h>

#include "secrets.h"

#define FW_NAME    "MediBot"
#define FW_VERSION "2.1.22"

// kartı burdan seçicen
#define BOARD_DENEYAP_1A_V2
//#define BOARD_ESP32_DEVKIT
// BURDA! BURDA!

#if defined(BOARD_DENEYAP_1A_V2) && defined(BOARD_ESP32_DEVKIT)
  #error "knki birini yorum satırına alsana ne dedim sana. iki kart ile olmaz bu."
#endif

#if defined(BOARD_DENEYAP_1A_V2)
  #define BOARD_NAME "Deneyap Kart 1A v2"
  #define PIN_LDR   A0
  #define PIN_BLUE  D0
  #define PIN_RED   D1
  #define PIN_BUZ   D4
  #define PIN_BTN   0
  #define PIN_BAT   A1
  #define LDR_ESIK_VARSAYILAN  500
#elif defined(BOARD_ESP32_DEVKIT)
  #define BOARD_NAME "ESP32 DevKit"
  #define PIN_LDR   34
  #define PIN_BLUE  25
  #define PIN_RED   26
  #define PIN_BUZ   27
  #define PIN_BTN   0
  #define PIN_BAT   35
  #define LDR_ESIK_VARSAYILAN  800
#else
  #error "bu sefer kartı seçmedin... senle çok işimiz var bence"
#endif

#define LCD_ADDR 0x27

// BLE Provisioning değişkenleri
bool provActive = false;
unsigned long provFailAt = 0;
String provPoP = "";
String serverUrl = "";
String regKey = "";
unsigned long btnPressStart = 0;
bool btnHandled = false;

// ayarlar burda istersen oyna ama sakın bozma
const unsigned long ACIK_SURE_MS   = 1500;
const unsigned long KACIRMA_MS     = 15UL * 60000;
const unsigned long ERTELE_MS      = 10UL * 60000;
const unsigned long ALARM_GRACE_S  = 120;
const long  UTC_OFFSET_SN          = 3 * 3600;
const int   MAX_AL                 = 8;

// wi-fi düz şekilde
const unsigned long WIFI_RETRY_MS   = 20000;                    // wifi kopunca kaç ms sonra tekrar deneyeyim
const unsigned long WC_WINDOW_MS[3] = {5000, 15000, 30000};     // yeni ağa bağlanırken sırayla 5, 15, 30 sn bekliyorum, olmazsa pes ediyorum
const unsigned long WC_REVERT_MS    = 20000;                    // 3 deneme de patlarsa eski ağa dönmek için bekleme süresi

// eşik ayarı (/esik): 2 durum x 15 sn x 3 tur = tam 90 sn, kahveni al gel
const unsigned long CAL_PHASE_MS  = 15000;
const unsigned long CAL_SETTLE_MS = 5000;   // her fazın ilk 5 sn'si "hazırlan" süresi, o sırada ölçüm yapmıyorum
const int           CAL_ROUNDS    = 3;
const int           CAL_MIN_DIFF  = 200;    // açık/kapalı farkı bundan azsa kaydetmem, kablo falan çıkmıştır

const unsigned long DIALOG_TIMEOUT_MS = 120000;

// sunucu ile konuşma ayarları (bilgisayardaki server.py)
const unsigned long POLL_MS       = 2000;                    // sunucuya "bana komut var mı?" diye sorma sıklığı
const unsigned long POLL_MAX_MS   = 15000;                   // sunucu yoksa en fazla bu kadar yavaşlarım, cihaz takılmasın
const int           OUTBOX_MAX    = 8;                       // gönderemediğim mesajlar için kuyruk boyu
const unsigned long OUTBOX_TTL_MS = 30UL * 60000;            // 30 dk'dan eski mesajı yollamıyorum, bayat olur
// butonlar (Aldım / 10 dk ertele / Ayarlar) artık sunucuda tanımlı, bizim işimiz yok :)

// pil (1S LiPo): BAT+ --100k-- PIN_BAT --100k-- GND
const float BAT_BOLUCU    = 2.0f;    // iki direnc esit oldugu icin pil = pin x 2
const float BAT_KALIBRE   = 1.000f;  // multimetre / cihazin okudugu (orn. 4.10 / 4.05 = 1.012)
const float BAT_YOK_V     = 2.5f;    // bunun alti: pil takili degil, ekranda gosterme
const int   BAT_AZ_YUZDE  = 15;      // bu yuzdede uyar
const int   BAT_NORMAL_YUZDE = 25;   // bunun ustune cikinca uyari yeniden kurulur

float batV = 0;                      // filtrelenmis pil voltaji
int batYuzde = -1;                   // -1 = pil yok
bool batAz = false;
unsigned long lastBatRead = 0;

// NESNELER
LiquidCrystal_I2C lcd(LCD_ADDR, 16, 2);
Preferences prefs;

//alarm burdaaa
struct Alarm {
  uint8_t h;
  uint8_t m;
  char label[16];
};

Alarm alarms[MAX_AL];
int alN = 0;
uint32_t lastFired[MAX_AL] = {0};
uint8_t todayRes[MAX_AL] = {0};   // 0=henüz bir şey yok, 1=aldı, 2=kaçırdı
int todayYday = -1;

enum State { BEKLE, ALARM, ALINDI, KACIRILDI };
State st = BEKLE;

int ldrBase = 0;
int ldrEsik = LDR_ESIK_VARSAYILAN;
int lastLdrVal = 0;
unsigned long openSince = 0;
unsigned long stStart = 0;
unsigned long lastLcd = 0, lastLdrRead = 0, lastAlarmCheck = 0, lastAdapt = 0;
unsigned long beepUntil = 0;
bool snoozed = false;
unsigned long snoozeAt = 0;
bool wasOpen = false;
int activeIdx = -1;
String activeLabel = "Doz";

bool ntpConfigured = false;

String lastTaken = "-";

// yine wi-fi
String wifiSSID = "";
String wifiPass = "";
unsigned long wifiLastTry = 0;
unsigned long wifiDownSince = 0;
bool wifiWasUp = false;

// wi-fi burdan değişitiriliyor
bool wcActive = false;
bool wcReverting = false;
int wcAttempt = 0;
unsigned long wcStart = 0;
String wcSSID = "";
String wcPass = "";

// adım adım böyle olcak
enum DialogState {
  DIALOG_NONE,
  DIALOG_WAIT_NAME,
  DIALOG_WAIT_COUNT,
  DIALOG_WAIT_TIME,
  DIALOG_WAIT_WIFI_SSID,
  DIALOG_WAIT_WIFI_PASS
};
DialogState dialogState = DIALOG_NONE;
String dialogName = "";
String dialogWifiSSID = "";
uint8_t dialogCount = 0;
uint8_t dialogCurrent = 0;
uint8_t dialogHours[8];
uint8_t dialogMinutes[8];
unsigned long dialogLast = 0;

// /esik için
bool calActive = false;
int calRound = 0;
int calPhase = 0;                 // 0 = kutu KAPALI, 1 = kutu AÇIK
unsigned long calPhaseStart = 0;
unsigned long calLastEdit = 0;
long calSum = 0;
int calCnt = 0;
int calClosed[3] = {0, 0, 0};
int calOpen[3] = {0, 0, 0};
long calMsgId = 0;

// tabikide bu benim için hata ayıklama için
bool debugMode = false;

// sunucu tarafı (v2'nin yeni oyuncakları)
String devId = "";                 // MB-XXXXXXXXXXXX, mac adresimden türetiyorum, her cihazda farklı
String devKey = "";                // sunucunun kayıtta verdiği gizli anahtar, NVS'te saklı, kimseye gösterme
String srvCode = "";               // ekranda çıkan BAGLAN KODU (eşleşince boşalıyor)
bool srvPaired = false;            // telegramdan /baglan yapıldı mı
bool srvConflict = false;          // sunucu "bu cihaz zaten birine bağlı" dediyse true (telegramdan /ayril lazım)
bool srvOnline = false;            // sunucuya son konuşmam başarılı mıydı
bool welcomePending = true;        // karşılama mesajı atılacak mı
int srvFails = 0;                  // art arda kaç kere sunucuya ulaşamadım
int srvLastCode = 0;               // son http cevabı (debug için, 401 = reg_key yanlış, -1 = sunucuya ulaşamadım)
unsigned long srvNextAt = 0;       // sunucuya bir sonraki konuşma zamanı
long ackId = 0;                    // işlediğim son komutun numarası

struct OutMsg {                    // gönderilmeyi bekleyen mesaj
  String body;
  unsigned long at;
};
OutMsg outbox[OUTBOX_MAX];
int outN = 0;

// kullanmadan önce haber vermem lazım yoksa derleyici kızıyor
void cancelCalibration(const String &why);
String listAlarms();
String welcomeText();
void handleText(String text);
void say(const String &text);

// yardımcı elemanlar

String twoDigit(int v) {
  char b[8];
  sprintf(b, "%02d", v);
  return String(b);
}

String hhmm(uint8_t h, uint8_t m) {
  return twoDigit(h) + ":" + twoDigit(m);
}

bool allDigits(const String &s) {
  if (s.length() == 0) return false;
  for (unsigned int i = 0; i < s.length(); i++) {
    char c = s.charAt(i);
    if (c < '0' || c > '9') return false;
  }
  return true;
}

// feat: m artik referans
bool parseTimeFlexible(const String &tok, uint8_t &h, uint8_t &m) {
  String t = tok;
  t.trim();
  t.replace(".", ":");
  int c = t.indexOf(':');
  if (c <= 0 || c >= (int)t.length() - 1) return false;
  String hs = t.substring(0, c);
  String ms = t.substring(c + 1);
  hs.trim(); ms.trim();
  if (!allDigits(hs) || !allDigits(ms)) return false;
  long hh = hs.toInt();
  long mm = ms.toInt();
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return false;
  h = (uint8_t)hh;
  m = (uint8_t)mm;
  return true;
}

void addAlarmRaw(uint8_t h, uint8_t m, const String &label) {
  if (alN >= MAX_AL) return;
  alarms[alN].h = h;
  alarms[alN].m = m;
  String l = label;
  l.trim();
  l.replace("|", "/");
  l.replace(";", ",");
  if (l.length() == 0) l = "Doz";
  if (l.length() > 15) l = l.substring(0, 15);
  strncpy(alarms[alN].label, l.c_str(), sizeof(alarms[alN].label) - 1);
  alarms[alN].label[sizeof(alarms[alN].label) - 1] = 0;
  lastFired[alN] = 0;
  todayRes[alN] = 0;
  alN++;
}

void saveAlarms() {
  String s;
  for (int i = 0; i < alN; i++) {
    s += hhmm(alarms[i].h, alarms[i].m);
    s += "|";
    s += alarms[i].label;
    if (i < alN - 1) s += ";";
  }
  prefs.putString("alarms", s);
}

void loadAlarms() {
  alN = 0;
  String s = prefs.getString("alarms", "");
  if (s.length() > 0) {
    int pos = 0;
    while (pos < (int)s.length() && alN < MAX_AL) {
      int e = s.indexOf(';', pos);
      String item = (e < 0) ? s.substring(pos) : s.substring(pos, e);
      pos = (e < 0) ? s.length() : e + 1;
      int p = item.indexOf('|');
      if (p < 0) continue;
      String tstr = item.substring(0, p);
      String lbl = item.substring(p + 1);
      uint8_t h = 0, m = 0;
      if (parseTimeFlexible(tstr, h, m)) addAlarmRaw(h, m, lbl);
    }
  }
  if (alN == 0) {
    addAlarmRaw(9, 0, "Sabah");
    addAlarmRaw(21, 0, "Aksam");
    saveAlarms();
  }
}

String alarmsToString() {
  String s;
  for (int i = 0; i < alN; i++) {
    if (i) s += " ";
    s += hhmm(alarms[i].h, alarms[i].m) + " [" + alarms[i].label + "]";
  }
  return s;
}

String listAlarms() {
  if (alN == 0) return "Kayıtlı alarm yok.";
  String s = "Alarmlar:\n";
  for (int i = 0; i < alN; i++) {
    s += String(i + 1) + ") " + hhmm(alarms[i].h, alarms[i].m) + "  [" + alarms[i].label + "]";
    if (i < alN - 1) s += "\n";
  }
  return s;
}

String nowStamp() {
  struct tm t;
  if (!getLocalTime(&t, 0)) return "--.-- --:--";
  char b[20];
  strftime(b, sizeof(b), "%d.%m %H:%M", &t);
  return String(b);
}

void lcdLine(int row, String s) {
  while (s.length() < 16) s += ' ';
  lcd.setCursor(0, row);
  lcd.print(s.substring(0, 16));
}

int ldrOku() {
  long t = 0;
  for (int i = 0; i < 10; i++) {
    t += analogRead(PIN_LDR);
    delay(2);
  }
  return (int)(t / 10);
}

// ===================== pil =====================

float batOkuVolt() {
  uint32_t t = 0;
  for (int i = 0; i < 16; i++) t += analogReadMilliVolts(PIN_BAT);
  return (t / 16) / 1000.0f * BAT_BOLUCU * BAT_KALIBRE;
}

// LiPo desarj egrisi duz degil, o yuzden tablodan ara deger aliyorum (yaklasik)
int lipoYuzde(float v) {
  const float V[] = {3.30, 3.60, 3.70, 3.75, 3.79, 3.83, 3.87, 3.92, 3.98, 4.08, 4.18};
  const int   Y[] = {   0,    5,   12,   20,   30,   40,   50,   60,   70,   85,  100};
  if (v <= V[0]) return 0;
  for (int i = 1; i < 11; i++) {
    if (v <= V[i]) return Y[i - 1] + (int)((v - V[i - 1]) / (V[i] - V[i - 1]) * (Y[i] - Y[i - 1]));
  }
  return 100;
}

void batGuncelle() {
  float v = batOkuVolt();
  if (v < BAT_YOK_V) {
    batV = 0;
    batYuzde = -1;
    batAz = false;
    return;
  }
  batV = (batV < BAT_YOK_V) ? v : batV * 0.8f + v * 0.2f;   // ziplamasin diye yumusatiyorum
  batYuzde = lipoYuzde(batV);
  if (!batAz && batYuzde <= BAT_AZ_YUZDE) {
    batAz = true;
    say("Pil azaldı (%" + String(batYuzde) + "). Cihazı şarja tak.");
  } else if (batAz && batYuzde >= BAT_NORMAL_YUZDE) {
    batAz = false;
  }
}

// ikon karakterleri 1..6 (0'i kullanmiyorum, String'i keser)
void batIkonYukle() {
  for (int seviye = 0; seviye <= 5; seviye++) {
    uint8_t g[8];
    g[0] = 0b01110;                       // pilin basi
    g[1] = 0b11111;                       // ust kenar
    for (int r = 2; r <= 6; r++) g[r] = (7 - r <= seviye) ? 0b11111 : 0b10001;
    g[7] = 0b11111;                       // alt kenar
    lcd.createChar(seviye + 1, g);
  }
}

// ekranin sag ustu icin 5 karakter: ikon + yuzde
String batYazi() {
  if (batYuzde < 0) return "     ";
  char b[8];
  snprintf(b, sizeof(b), "%3d%%", batYuzde);
  String s;
  s += (char)(1 + (batYuzde + 10) / 20);
  s += b;
  return s;
}

String nextAlarmText(const struct tm &t) {
  if (alN == 0) return "Alarm yok";
  int nowM = t.tm_hour * 60 + t.tm_min;
  int best = -1, bestD = 100000;
  for (int i = 0; i < alN; i++) {
    int d = alarms[i].h * 60 + alarms[i].m - nowM;
    if (d <= 0) d += 1440;
    if (d < bestD) { bestD = d; best = i; }
  }
  return "Siradaki " + hhmm(alarms[best].h, alarms[best].m);
}

// ===================== sunucu ile konuşma (v2'nin kalbi burası) =====================
// bak dostum, artık telegram ile işimiz yok. bilgisayardaki server.py ile düz http ile konuşuyoruz.
// 3 tane uç var:  /register (ilk tanışma),  /poll (bana komut var mı?),  /send (mesaj yolla)
// sunucu kapalıysa panik yok: alarm yine çalar, mesajlar kuyrukta bekler, sunucu gelince hepsi gider.

// json içine yazı koyarken tırnak falan patlamasın diye kaçış karakterleri ekliyorum
String jsonEscape(const String &s) {
  String o;
  o.reserve(s.length() + 8);
  for (unsigned int i = 0; i < s.length(); i++) {
    char c = s.charAt(i);
    if (c == '"') o += "\\\"";
    else if (c == '\\') o += "\\\\";
    else if (c == '\n') o += "\\n";
    else if ((uint8_t)c < 0x20) o += ' ';
    else o += c;
  }
  return o;
}

// arduinojson v6 mı v7 mi bilmiyorum, ikisinde de derlensin diye böyle yaptım
#if ARDUINOJSON_VERSION_MAJOR >= 7
  #define JDOC(name) JsonDocument name
#else
  #define JDOC(name) DynamicJsonDocument name(3072)
#endif

// BLE Provisioning Yardımcıları
String getOrGeneratePoP() {
  String p = prefs.getString("pop", "");
  if (p.length() == 0) {
    const char popAlpha[] = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    p = "";
    for (int i = 0; i < 8; i++) {
      p += popAlpha[esp_random() % (sizeof(popAlpha) - 1)];
    }
    prefs.putString("pop", p);
  }
  return p;
}

void stopProvisioningMode() {
  if (!provActive) return;
  provActive = false;
  // ESP32 core 3.x: end() yerine endProvision(). BLE bellegi
  // FREE_BTDM handler'i tarafindan otomatik serbest birakilir.
  WiFiProv.endProvision();
  Serial.println("BLE Provisioning sonlandirildi ve BLE bellegi serbest birakildi.");
}

// ESP32 core 3.x protocomm handler imzasi: ilk parametre session_id
esp_err_t customProvHandler(uint32_t session_id, const uint8_t *in_buf, ssize_t in_len,
                            uint8_t **out_buf, ssize_t *out_len, void *priv_data) {
  (void)session_id;
  (void)priv_data;
  if (in_buf && in_len > 0) {
    // in_buf NUL sonlandırmalı DEĞİL: uzunluğu vererek oku (taşma/çöp veri yok).
    String payload((const char*)in_buf, (unsigned int)in_len);
    JDOC(doc);
    if (!deserializeJson(doc, payload)) {
      String newUrl = doc["server_url"] | "";
      String newRegKey = doc["reg_key"] | "";
      if (newUrl.length() > 0) {
        newUrl.trim();
        if (newUrl != serverUrl) {
          serverUrl = newUrl;
          prefs.putString("srv_url", serverUrl);
          // Sunucu adresi değişti, eski cihaz anahtarını sil!
          devKey = "";
          prefs.remove("dkey");
        }
      }
      if (newRegKey.length() > 0) {
        newRegKey.trim();  // trim() void dondurur, once kirp sonra ata
        regKey = newRegKey;
        prefs.putString("reg_key", regKey);
      }
    }
  }
  const char *resp = "{\"status\":\"ok\"}";
  *out_len = strlen(resp);
  *out_buf = (uint8_t *)strdup(resp);
  return ESP_OK;
}

void SysProvEvent(arduino_event_t *sys_event) {
  switch (sys_event->event_id) {
    case ARDUINO_EVENT_PROV_CRED_RECV:
      Serial.println("Wi-Fi bilgileri alindi.");
      // Bilgileri burada al: CRED_SUCCESS aninda WiFi.SSID() bos olabilir
      wifiSSID = (const char *)sys_event->event_info.prov_cred_recv.ssid;
      wifiPass = (const char *)sys_event->event_info.prov_cred_recv.password;
      prefs.putString("ssid", wifiSSID);
      prefs.putString("pass", wifiPass);
      break;
    case ARDUINO_EVENT_PROV_CRED_SUCCESS:
      Serial.println("Wi-Fi basariyla baglandi, provisioning tamamlandi.");
      prefs.putBool("prov_fail", false);
      stopProvisioningMode();
      break;
    case ARDUINO_EVENT_PROV_CRED_FAIL:
      Serial.println("Wi-Fi baglanti hatasi (sifre yanlis olabilir). Kayitli bilgi silindi.");
      prefs.putBool("prov_fail", true);
      prefs.remove("ssid");
      prefs.remove("pass");
      provFailAt = millis();
      break;
    default:
      break;
  }
}

void scanAndPrintWifiNetworks() {
  Serial.println("---- YAKINDAKI WIFI AGINLARI (ESP32 taramasi) ----");
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  delay(150);
  int n = WiFi.scanNetworks(false, true);
  if (n <= 0) {
    Serial.println("Ag bulunamadi.");
  } else {
    for (int i = 0; i < n; i++) {
      Serial.printf("%2d) %-28s %4d dBm  %s\n",
                    i + 1,
                    WiFi.SSID(i).c_str(),
                    WiFi.RSSI(i),
                    (WiFi.encryptionType(i) == WIFI_AUTH_OPEN) ? "Acik" : "Sifreli");
    }
  }
  WiFi.scanDelete();
  WiFi.mode(WIFI_OFF);
  delay(150);
  Serial.println("--------------------------------------------------");
}

void startProvisioningMode() {
  if (provActive) return;
  provActive = true;
  provPoP = getOrGeneratePoP();
  String serviceName = "PROV_" + devId;

  // Etraftaki aglari ESP32 ile tarayip seri porta yaz (LCD yok, ekran seri port).
  scanAndPrintWifiNetworks();

  // ESP32 core 3.x: STA hala baglanmaya calisiyorsa provisioning manager
  // baslatilamaz ("sta is connecting, cannot set config"). Once WiFi'yi durdur.
  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);
  delay(200);

  // Kayitli eski agi initProvision'dan ONCE sil; aksi halde initProvision icindeki
  // WiFi.STA.begin(false) eski aga baglanip tek radyoyu BLE'den calar (133 hatasi).
  WiFi.setAutoReconnect(false);
  WiFi.persistent(false);
  esp_wifi_restore();
  delay(300);

  WiFi.onEvent(SysProvEvent);

  // ESP32 core 3.x akisi:
  // 1) manager'i baslat (provisioning'i henuz baslatma)
  // 2) custom endpoint'i olustur
  // 3) provisioning'i baslat
  // 4) endpoint handler'ini kaydet
  // 3. parametre reset_provisioned=true: cihaz daha once kurulmus olsa bile
  // BLE provisioning'i zorla baslat. Aksi halde beginProvision "Already Provisioned"
  // deyip manager'i kapatiyor ve uygulama cihazi hic goremiyor.
  WiFiProv.initProvision(NETWORK_PROV_SCHEME_BLE, NETWORK_PROV_SCHEME_HANDLER_FREE_BTDM, true);

  // ONEMLI: initProvision() Wi-Fi'yi STA modunda birakir; provisioning
  // yoneticisi Wi-Fi taramasi icin bu moda ihtiyac duyar. Burada WIFI_OFF
  // YAPMA (yapilirsa "Failed to set Wi-Fi mode to STA" -> BLE reklami baslamaz).
  // Kayitli ag silindigi ve oto-baglanma kapali oldugu icin STA bos durur.

  if (network_prov_mgr_endpoint_create("custom-config") != ESP_OK) {
    Serial.println("custom-config endpoint olusturulamadi!");
  }

  // ONEMLI: Guvenlik SEVIYE 1 (PoP dogrulamali) kullaniliyor.
  // Arduino core'da NETWORK_PROV_SECURITY varsayilani, sdkconfig'de security
  // version 0 destekli oldugu icin SECURITY_0'a dusuyor; o durumda PoP kodu
  // hic kontrol edilmiyordu ve yanlis PoP ile de kurulum yapilabiliyordu.
  WiFiProv.beginProvision(
    NETWORK_PROV_SCHEME_BLE,
    NETWORK_PROV_SCHEME_HANDLER_FREE_BTDM,
    NETWORK_PROV_SECURITY_1,
    provPoP.c_str(),
    serviceName.c_str()
  );

  if (network_prov_mgr_endpoint_register("custom-config", customProvHandler, NULL) != ESP_OK) {
    Serial.println("custom-config endpoint handler kaydedilemedi!");
  }

  Serial.println("=====================================");
  Serial.println("BLE PROVISIONING MODU ACIK");
  Serial.println("Cihaz Adi : " + serviceName);
  Serial.println("PoP Kodu  : " + provPoP);
  Serial.println("=====================================");
}

// sunucuya tek bir istek atan fonksiyon. döner: http kodu (ulaşamazsa -1)
// kayit = true ise /register için gizli reg_key'i de ekliyorum
int httpCall(const char *method, const String &path, const String &body, String &resp, bool kayit) {
  if (WiFi.status() != WL_CONNECTED) { srvLastCode = -1; return -1; }
  // DUZELTME: wc, http'den ONCE tanimlanmali. yoksa wc once yok olur, http sonra ona stop() cagirir (use-after-free -> pbuf_free assert / LoadProhibited)
  WiFiClient wc;
  HTTPClient http;
  http.setReuse(false);           // baglantiyi acik birakma
  if (!http.begin(wc, serverUrl + path)) { srvLastCode = -1; return -1; }
  http.setConnectTimeout(1500);   // sunucu kapalıysa en fazla 1.5 sn bekle, daha fazla bekletme beni
  http.setTimeout(3000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Connection", "close");
  http.addHeader("X-Fw", FW_VERSION);
  if (kayit) http.addHeader("X-Reg-Key", regKey);
  if (devKey.length() > 0) {
    http.addHeader("X-Device-Id", devId);
    http.addHeader("X-Device-Key", devKey);
  }
  int code = (strcmp(method, "POST") == 0) ? http.POST(body) : http.GET();
  if (code > 0) resp = http.getString();
  http.end();
  srvLastCode = code;
  if (code == 401 && !kayit) {
    // sunucu beni tanımıyor (veritabanı sıfırlanmış olabilir), anahtarı unutup yeniden kayıt olacağım
    devKey = "";
    prefs.remove("dkey");
    srvPaired = false;
  }
  return code;
}

// ilk tanışma: sunucuya "ben MB-XXXX" diyorum, o da bana gizli anahtar ve bağlan kodu veriyor
bool srvRegister() {
  String resp;
  int c = httpCall("POST", "/register", "{\"device_id\":\"" + devId + "\"}", resp, true);
  if (c == 409) { srvConflict = true; return false; }   // bu cihaz zaten birine bağlı, telegramdan /ayril lazım
  if (c != 200) return false;
  JDOC(doc);
  if (deserializeJson(doc, resp)) return false;
  String key = doc["secret"] | "";
  String code = doc["code"] | "";
  if (key.length() == 0) {
    // Sunucu "anahtarını korudum" dediyse mevcut cihaz anahtarıyla devam et.
    if (devKey.length() > 0 && code.length() > 0) {
      srvCode = code;
      srvPaired = false;
      srvConflict = false;
      return true;
    }
    return false;
  }
  devKey = key;
  srvCode = code;
  srvPaired = false;
  srvConflict = false;
  ackId = 0;
  prefs.putString("dkey", devKey);
  return true;
}

// "bana komut var mı?" diye soruyorum. varsa tek tek işliyorum
bool srvPoll() {
  String resp;
  int c = httpCall("GET", "/poll?ack=" + String(ackId), "", resp, false);
  if (c != 200) return false;
  JDOC(doc);
  if (deserializeJson(doc, resp)) return false;
  bool paired = doc["paired"] | false;
  String code = doc["code"] | "";
  if (!paired && srvPaired) welcomePending = true;   // /ayril yapıldı, tekrar bağlanınca yine selam vereyim
  srvPaired = paired;
  srvCode = paired ? String("") : code;
  srvConflict = false;
  if (paired && welcomePending) {      // eşleştik (ya da cihaz yeni açıldı), selam verelim
    welcomePending = false;
    say(welcomeText());
  }
  JsonArray cmds = doc["commands"].as<JsonArray>();
  for (JsonObject cmd : cmds) {
    long id = cmd["id"] | 0L;
    if (id <= ackId) continue;         // bunu zaten işlemiştim
    String text = cmd["text"] | "";
    ackId = id;
    handleText(text);
  }
  return true;
}

// ---- giden mesaj kuyruğu: sunucuya ulaşamazsam mesajı kaybetmiyorum, bekletiyorum ----

void outPop() {
  for (int i = 1; i < outN; i++) outbox[i - 1] = outbox[i];
  if (outN > 0) outN--;
}

void outPush(const String &body) {
  if (outN >= OUTBOX_MAX) outPop();    // kuyruk doluysa en eskiyi atıyorum
  outbox[outN].body = body;
  outbox[outN].at = millis();
  outN++;
  if (srvFails == 0) srvNextAt = 0;    // sunucu sağlamsa hemen göndereyim, 2 sn beklemeyeyim
}

// kuyruktakileri sırayla yolluyorum. ağ ya da sunucu sorunu çıkarsa duruyorum, sonra tekrar denerim
bool flushOutbox(unsigned long now) {
  int tries = 0;
  while (outN > 0 && tries < 3) {
    if (now - outbox[0].at > OUTBOX_TTL_MS) { outPop(); continue; }   // bayatlamış, at gitsin
    String resp;
    int c = httpCall("POST", "/send", outbox[0].body, resp, false);
    tries++;
    if (c == 200) { outPop(); continue; }
    if (c >= 400 && c < 500 && c != 401) { outPop(); continue; }       // 409 falan: kimse dinlemiyor, tekrar denemenin anlamı yok
    return false;                                                      // 401, 5xx ya da ulaşamadım
  }
  return true;
}

// mesaj yollama: to = "owner" (sadece sahibi) ya da "all" (yakınlara da), kb = "alarm" / "ayar" / ""
// evTur doluysa sunucu bunu olay olarak da kaydediyor (/rapor için)
void queueSend(const String &text, const char *to, const char *kb, const String &viewerText, const char *evTur, const String &evEtiket) {
  String j = "{\"text\":\"" + jsonEscape(text) + "\",\"to\":\"" + to + "\"";
  j += ",\"mid\":\"" + String(esp_random(), HEX) + String(esp_random(), HEX) + "\"";   // tekrar gönderim ayıklansın
  if (kb[0]) j += String(",\"kb\":\"") + kb + "\"";
  if (viewerText.length() > 0) j += ",\"viewer_text\":\"" + jsonEscape(viewerText) + "\"";
  if (evTur[0]) j += String(",\"event\":{\"tur\":\"") + evTur + "\",\"etiket\":\"" + jsonEscape(evEtiket) + "\"}";
  j += "}";
  outPush(j);
}

// en çok kullandığım: sahibine düz mesaj yolla
void say(const String &text) {
  queueSend(text, "owner", "", "", "", "");
}

// bunlar kuyruğa girmiyor, hemen gidiyor (eşik ayarında mesajı düzenlemek için id lazım)
long srvSendNow(const String &text) {
  String resp;
  int c = httpCall("POST", "/send", "{\"text\":\"" + jsonEscape(text) + "\"}", resp, false);
  if (c != 200) return 0;
  JDOC(doc);
  if (deserializeJson(doc, resp)) return 0;
  return doc["message_id"] | 0L;
}

bool srvEdit(long msgId, const String &text) {
  String resp;
  int c = httpCall("POST", "/send", "{\"text\":\"" + jsonEscape(text) + "\",\"edit_message_id\":" + String(msgId) + "}", resp, false);
  return c == 200;
}

// asıl iş: loop içinde sürekli çağrılıyor. zamanı gelmediyse hiçbir şey yapmadan çıkıyor
void serverTick(unsigned long now) {
  if (provActive) return;          // kurulum modu sirasinda sunucu/Wi-Fi trafigi BLE'yi bozmasin
  if (WiFi.status() != WL_CONNECTED || wcActive) return;
  if (now < srvNextAt) return;
  bool ok;
  if (devKey.length() == 0) ok = srvRegister();          // henüz tanışmadık
  else ok = flushOutbox(now) && srvPoll();               // önce bekleyen mesajlar, sonra komutlar
  if (ok) {
    srvFails = 0;
    srvOnline = true;
    srvNextAt = now + POLL_MS;
  } else {
    srvFails++;
    if (srvFails >= 2) srvOnline = false;
    unsigned long wait = POLL_MS << (srvFails > 3 ? 3 : srvFails);   // 4 sn, 8 sn, 16 sn...
    srvNextAt = now + (wait > POLL_MAX_MS ? POLL_MAX_MS : wait);
  }
}

// ===================== durum geçişleri (alarm çalıyor, alındı, kaçırıldı...) =====================

void startAlarm(const String &label, int idx) {
  if (calActive) cancelCalibration("Alarm zamanı geldi.");
  st = ALARM;
  stStart = millis();
  snoozed = false;
  openSince = 0;
  activeIdx = idx;
  activeLabel = (label.length() > 0) ? label : "Doz";
  String owner = "İlaç zamanı! (" + activeLabel + ")\nKutuyu aç ya da butona bas.";
  String yakin = "İlaç zamanı (" + activeLabel + ")";
  queueSend(owner, "all", "alarm", yakin, "alarm", activeLabel);   // butonlu mesaj sahibine, düz mesaj yakınlara
}

void markTaken() {
  lastTaken = nowStamp();
  prefs.putString("son", lastTaken);
  if (activeIdx >= 0 && activeIdx < alN) todayRes[activeIdx] = 1;
  st = ALINDI;
  stStart = millis();
  snoozed = false;
  queueSend("İlaç alındı: " + lastTaken, "all", "", "", "alindi", activeLabel);   // /rapor için olay olarak da kaydoluyor
}

void snoozeAlarm() {
  st = BEKLE;
  snoozed = true;
  snoozeAt = millis() + ERTELE_MS;
  openSince = 0;
  say("10 dk ertelendi. (" + activeLabel + ")");
}

void markMissed(bool timeout) {
  st = KACIRILDI;
  stStart = millis();
  snoozed = false;
  if (activeIdx >= 0 && activeIdx < alN) todayRes[activeIdx] = 2;
  String m = "Doz KAÇIRILDI! (" + activeLabel + ")";
  if (timeout) m += "\n15 dk içinde ilaç alınmadı.";
  queueSend(m, "all", "", "", "kacirildi", activeLabel);
}

// yeni alarm geldi ama eskisine hala cevap yok mu? o zaman eskisi kaçırıldı say gitsin
void abandonCurrent() {
  if (st == ALARM || (st == BEKLE && snoozed)) markMissed(false);
}

time_t alarmTargetEpoch(const Alarm &a, const struct tm &nowTm) {
  struct tm tmp = nowTm;
  tmp.tm_hour = a.h;
  tmp.tm_min = a.m;
  tmp.tm_sec = 0;
  tmp.tm_isdst = -1;
  return mktime(&tmp);
}

void checkAlarms(const struct tm &t) {
  time_t nowT = time(nullptr);
  if (nowT < 1600000000) return;   // saat daha internetten gelmedi, bekle dostum
  for (int i = 0; i < alN; i++) {
    time_t base = alarmTargetEpoch(alarms[i], t);
    if (base <= 0) continue;
    for (int d = 0; d < 2; d++) {   // bugüne de bakıyorum düne de (gece yarısı sorun çıkarmasın diye)
      time_t tgt = base - (time_t)d * 86400;
      long diff = (long)(nowT - tgt);
      if (diff < 0 || diff > (long)ALARM_GRACE_S) continue;
      if (lastFired[i] == (uint32_t)tgt) continue;
      // aynı saatte iki alarm varsa ikisini birden işaretliyorum, yoksa mesaj ikiye katlanıyor
      for (int j = 0; j < alN; j++) {
        if (alarms[j].h == alarms[i].h && alarms[j].m == alarms[i].m) lastFired[j] = (uint32_t)tgt;
      }
      abandonCurrent();
      startAlarm(String(alarms[i].label), i);
      return;
    }
  }
}

// ===================== wi-fi (bloklamıyor, merak etme) =====================

// sadece açılışta kullanıyorum: en fazla timeoutMs kadar bekler, LCD'ye de kaç saniyedir beklediğini yazar
bool bootWifi(unsigned long timeoutMs) {
  WiFi.mode(WIFI_STA);
  WiFi.begin(wifiSSID.c_str(), wifiPass.c_str());
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < timeoutMs) {
    digitalWrite(PIN_BLUE, !digitalRead(PIN_BLUE));
    lcdLine(1, "WiFi baglan. " + String((millis() - t0) / 1000) + "s");
    delay(300);
  }
  digitalWrite(PIN_BLUE, LOW);
  return WiFi.status() == WL_CONNECTED;
}

void startWifiChange(const String &ssid, const String &pass) {
  say("\"" + ssid + "\" ağına bağlanılıyor (3 deneme: 5, 15, 30 sn).\n"
                 "Cihaz kısa süre çevrimdışı kalır, sonuç buraya gelecek.\n"
                 "Şifreni yazdığın mesajı sohbetten silmeyi unutma.");
  flushOutbox(millis());   // yukarıdaki mesaj gitsin, ondan sonra wi-fi'yi kesiyorum
  wcActive = true;
  wcReverting = false;
  wcAttempt = 0;
  wcSSID = ssid;
  wcPass = pass;
  wcStart = millis();
  WiFi.disconnect();
  WiFi.begin(wcSSID.c_str(), wcPass.c_str());
}

void wifiChangeTick(unsigned long now) {
  if (!wcActive) return;
  bool up = (WiFi.status() == WL_CONNECTED);
  if (!wcReverting) {
    if (up && WiFi.SSID() == wcSSID) {
      wifiSSID = wcSSID;
      wifiPass = wcPass;
      prefs.putString("ssid", wifiSSID);
      prefs.putString("pass", wifiPass);
      wcActive = false;
      wifiWasUp = true;
      wifiDownSince = 0;
      say("Yeni ağa bağlandı: " + wifiSSID);
      return;
    }
    if (now - wcStart > WC_WINDOW_MS[wcAttempt]) {
      wcAttempt++;
      WiFi.disconnect();
      if (wcAttempt < 3) {
        WiFi.begin(wcSSID.c_str(), wcPass.c_str());
      } else {
        wcReverting = true;
        WiFi.begin(wifiSSID.c_str(), wifiPass.c_str());
      }
      wcStart = now;
    }
  } else {
    if (up) {
      wcActive = false;
      wifiWasUp = true;
      wifiDownSince = 0;
      say("Yeni ağa bağlanılamadı (3 deneme). Eski ağa dönüldü: " + wifiSSID);
    } else if (now - wcStart > WC_REVERT_MS) {
      wcActive = false;
      wifiWasUp = false;
      wifiDownSince = now;
      wifiLastTry = now;
    }
  }
}

// ===================== eşik ayarı (/esik) =====================

String calText(unsigned long el) {
  long left = (long)CAL_PHASE_MS - (long)el;
  if (left < 0) left = 0;
  String m = "Eşik ayarı\n";
  m += "Tur " + String(calRound + 1) + "/" + String(CAL_ROUNDS) + "\n";
  m += (calPhase == 0) ? "KUTUYU KAPAT" : "KUTUYU AÇ";
  m += "\nKalan: " + String((left + 999) / 1000) + " sn";
  if (el < CAL_SETTLE_MS) m += " (hazırlan, ölçüm birazdan başlar)";
  else m += " (ölçülüyor)";
  return m;
}

void calUpdateMsg(unsigned long el) {
  if (calMsgId > 0) srvEdit(calMsgId, calText(el));
}

void startCalibration() {
  calActive = true;
  calRound = 0;
  calPhase = 0;
  calSum = 0;
  calCnt = 0;
  calPhaseStart = millis();
  calLastEdit = calPhaseStart;
  beepUntil = millis() + 120;
  calMsgId = srvSendNow(calText(0));   // id lazım ki sonra aynı mesajı güncelleyebileyim
  if (calMsgId <= 0) say(calText(0));
}

void cancelCalibration(const String &why) {
  calActive = false;
  calMsgId = 0;
  say("Eşik ayarı iptal edildi. " + why + " Eski değerler korundu.");
}

int avg3(const int *a) { return (a[0] + a[1] + a[2]) / 3; }
int spread3(const int *a) {
  int mn = a[0], mx = a[0];
  for (int i = 1; i < 3; i++) { if (a[i] < mn) mn = a[i]; if (a[i] > mx) mx = a[i]; }
  return mx - mn;
}

void calFinish() {
  calActive = false;
  int cAvg = avg3(calClosed), oAvg = avg3(calOpen);
  int cSp = spread3(calClosed), oSp = spread3(calOpen);
  int diff = abs(oAvg - cAvg);
  String m;
  if (diff < CAL_MIN_DIFF) {
    m = "Açık/kapalı farkı çok az (" + String(diff) + "). LDR kablosunu ve ışığı kontrol et.\n"
        "Eski değerler korundu. Tekrar: /esik";
  } else if (cSp > diff / 2 || oSp > diff / 2) {
    m = "Ölçümler tutarsız (kapalı ±" + String(cSp) + ", açık ±" + String(oSp) + ").\n"
        "Kutuyu her turda tam aç/kapat. Eski değerler korundu. Tekrar: /esik";
  } else {
    int es = constrain(diff / 2, 100, 2000);
    ldrEsik = es;
    ldrBase = cAvg;
    prefs.putInt("esik", es);
    m = "Eşik ayarı tamam\n";
    m += "Kapalı: " + String(cAvg) + "\nAçık: " + String(oAvg) + "\n";
    m += "Yeni eşik: " + String(es);
  }
  beepUntil = millis() + 250;
  if (!(calMsgId > 0 && srvEdit(calMsgId, m))) say(m);   // mesajı güncelleyemezsem yenisini atarım
  calMsgId = 0;
}

void calPhaseEnd(unsigned long now) {
  int v = (calCnt > 0) ? (int)(calSum / calCnt) : lastLdrVal;
  if (calPhase == 0) calClosed[calRound] = v;
  else calOpen[calRound] = v;
  calSum = 0;
  calCnt = 0;
  if (calPhase == 0) {
    calPhase = 1;
  } else {
    calPhase = 0;
    calRound++;
    if (calRound >= CAL_ROUNDS) {
      calFinish();
      return;
    }
  }
  calPhaseStart = now;
  calLastEdit = now;
  beepUntil = now + 120;
  calUpdateMsg(0);
}

void calTick(unsigned long now) {
  if (!calActive) return;
  unsigned long el = now - calPhaseStart;
  if (el >= CAL_PHASE_MS) {
    calPhaseEnd(now);
    return;
  }
  if (now - calLastEdit >= 5000) {
    calLastEdit = now;
    calUpdateMsg(el);
  }
}

// ===================== telegram komutları (sunucu iletiyor, ben işliyorum) =====================

String helpText() {
  return String(
    "MediBot v" FW_VERSION "\n"
    "/aldim - İlacı aldım\n"
    "/ertele - 10 dk ertele\n"
    "/durum - Durum özeti\n"
    "/bugun - Bugünün alarmları\n"
    "/liste - Alarm listesi\n"
    "/ekle - Alarm ekle (adım adım)\n"
    "/sil 2 - 2. alarmı sil\n"
    "/saat 09:00 21:00 - Tüm alarmları ayarla\n"
    "/ayarlar - WiFi, eşik, debug\n"
    "/esik - LDR eşik ayarı (90 sn)\n"
    "/iptal - Açık işlemi iptal et\n"
    "/rapor - Son 7 gün uyum raporu\n"
    "/davet - Yakının için davet kodu\n"
    "/yakinlar - Yakınları listele\n"
    "/baglan XXX-XXX - Cihazı bağla\n"
    "/ayril - Cihaz bağlantısını kaldır\n"
    "/help - Bu mesaj");
}

String debugInfo() {
  String m = "Debug\n";
  m += "Sürüm: " FW_VERSION " (" BOARD_NAME ")\n";
  m += "Uptime: " + String(millis() / 1000) + " sn\n";
  m += "Boş heap: " + String(ESP.getFreeHeap()) + " byte\n";
  m += "WiFi: " + WiFi.SSID() + " (" + String(WiFi.RSSI()) + " dBm)\n";
  m += "Sunucu: " + String(srvOnline ? "bağlı" : "yok") + " (son http " + String(srvLastCode) + "), eşleşme: " + String(srvPaired ? "var" : "yok") + ", kuyruk: " + String(outN) + "\n";
  m += "LDR: " + String(lastLdrVal) + " / taban " + String(ldrBase) + " / eşik " + String(ldrEsik) + "\n";
  m += "Durum: ";
  switch (st) {
    case BEKLE: m += "BEKLE"; break;
    case ALARM: m += "ALARM"; break;
    case ALINDI: m += "ALINDI"; break;
    case KACIRILDI: m += "KACIRILDI"; break;
  }
  m += "\nAlarmlar: " + alarmsToString();
  return m;
}

void cmdDurum() {
  String m = "MediBot v" FW_VERSION "\n";
  m += "Son alım: " + lastTaken + "\n";
  m += "Alarmlar: " + alarmsToString() + "\n";
  switch (st) {
    case ALARM:     m += "Durum: alarm çalıyor (" + activeLabel + ")"; break;
    case ALINDI:    m += "Durum: alındı"; break;
    case KACIRILDI: m += "Durum: kaçırıldı"; break;
    default:        m += snoozed ? "Durum: ertelendi" : "Durum: bekleniyor"; break;
  }
  m += "\nWiFi: ";
  m += (WiFi.status() == WL_CONNECTED) ? ("bağlı (" + String(WiFi.RSSI()) + " dBm)") : String("yok");
  if (batYuzde >= 0) m += "\nPil: %" + String(batYuzde) + " (" + String(batV, 2) + " V)";
  m += "\nEşik: " + String(ldrEsik) + " (taban " + String(ldrBase) + ")";
  if (debugMode) m += "\nDebug açık";
  say(m);
}

String todayText() {
  struct tm t;
  if (!getLocalTime(&t, 0)) return "Saat henüz alınamadı.";
  if (alN == 0) return "Bugün için alarm yok.";
  int nowM = t.tm_hour * 60 + t.tm_min;
  String s = "Bugün:\n";
  for (int i = 0; i < alN; i++) {
    int am = alarms[i].h * 60 + alarms[i].m;
    // emojileri sen kaldırmıştın, boş kalıyordu. yazıyla yazdım dostum
    String icon;
    if (st == ALARM && activeIdx == i) icon = "çalıyor";
    else if (todayRes[i] == 1) icon = "alındı";
    else if (todayRes[i] == 2) icon = "kaçırıldı";
    else if (am > nowM) icon = "bekliyor";
    else icon = "çalmadı";
    s += hhmm(alarms[i].h, alarms[i].m) + " [" + alarms[i].label + "] " + icon;
    if (i < alN - 1) s += "\n";
  }
  return s;
}

void handleDialogMessage(String text) {
  text.trim();
  dialogLast = millis();
  if (text == "/iptal") {
    dialogState = DIALOG_NONE;
    say("İşlem iptal edildi.");
    return;
  }

  switch (dialogState) {
    case DIALOG_WAIT_NAME: {
      dialogName = text;
      dialogName.replace("|", "/");
      dialogName.replace(";", ",");
      if (dialogName.length() == 0) dialogName = "Doz";
      if (dialogName.length() > 15) dialogName = dialogName.substring(0, 15);
      dialogState = DIALOG_WAIT_COUNT;
      say("Kaç doz? (1-" + String(MAX_AL - alN) + ")");
      break;
    }
    case DIALOG_WAIT_COUNT: {
      int freeSlots = MAX_AL - alN;
      if (!allDigits(text)) {
        say("Sayı gir. Örnek: 2 (1-" + String(freeSlots) + ")");
        return;
      }
      int c = text.toInt();
      if (c < 1 || c > freeSlots) {
        say("1-" + String(freeSlots) + " arası bir sayı gir. Boş yer: " + String(freeSlots));
        return;
      }
      dialogCount = (uint8_t)c;
      dialogCurrent = 0;
      dialogState = DIALOG_WAIT_TIME;
      say("1. doz saati? (örn. 09:30 veya 9.30)");
      break;
    }
    case DIALOG_WAIT_TIME: {
      uint8_t h = 0, m = 0;
      if (!parseTimeFlexible(text, h, m)) {
        say("Geçersiz saat. Örnek: 09:30");
        return;
      }
      dialogHours[dialogCurrent] = h;
      dialogMinutes[dialogCurrent] = m;
      dialogCurrent++;
      if (dialogCurrent < dialogCount) {
        say(String(dialogCurrent + 1) + ". doz saati? (örn. 09:30)");
      } else {
        for (int i = 0; i < dialogCount; i++) {
          String lbl = dialogName;
          if (dialogCount > 1) {
            String suf = " " + String(i + 1);
            if ((int)lbl.length() > 15 - (int)suf.length()) lbl = lbl.substring(0, 15 - suf.length());
            lbl += suf;
          }
          addAlarmRaw(dialogHours[i], dialogMinutes[i], lbl);
        }
        saveAlarms();
        dialogState = DIALOG_NONE;
        say("Kaydedildi.\n" + listAlarms());
      }
      break;
    }
    case DIALOG_WAIT_WIFI_SSID: {
      if (text.length() == 0 || text.length() > 32) {
        say("Ağ adı 1-32 karakter olmalı.");
        return;
      }
      dialogWifiSSID = text;
      dialogState = DIALOG_WAIT_WIFI_PASS;
      say("Ağ şifresi? (şifresiz ağ için - yaz)");
      break;
    }
    case DIALOG_WAIT_WIFI_PASS: {
      String pass = (text == "-") ? String("") : text;
      dialogState = DIALOG_NONE;
      startWifiChange(dialogWifiSSID, pass);
      break;
    }
    default:
      break;
  }
}

void handleText(String text) {
  text.trim();
  if (text.length() == 0) return;
  unsigned long now = millis();

  // bazen telegram /komut@BotAdi diye yolluyor, @ kısmını atıyorum
  if (text.startsWith("/")) {
    int sp = text.indexOf(' ');
    String cmd = (sp < 0) ? text : text.substring(0, sp);
    String rest = (sp < 0) ? String("") : text.substring(sp);
    int at = cmd.indexOf('@');
    if (at > 0) text = cmd.substring(0, at) + rest;
  }

  // adım adım (diyalog) açıkken yazı diyaloğa gider. ama araya bir komut girerse diyalog kapanır, komut çalışır
  if (dialogState != DIALOG_NONE) {
    if (text.startsWith("/") && text != "/iptal") {
      dialogState = DIALOG_NONE;
    } else {
      handleDialogMessage(text);
      return;
    }
  }

  if (text == "/start" || text == "/help") {
    say(helpText());
  } else if (text == "/aldim") {
    if (st == ALARM || st == KACIRILDI || (st == BEKLE && snoozed)) markTaken();
    else say("Şu an aktif alarm yok.");
  } else if (text == "/ertele") {
    if (st == ALARM) snoozeAlarm();
    else say("Şu an çalan alarm yok.");
  } else if (text == "/durum") {
    cmdDurum();
  } else if (text == "/liste") {
    say(listAlarms());
  } else if (text == "/bugun") {
    say(todayText());
  } else if (text == "/iptal") {
    if (calActive) cancelCalibration("");
    else say("İptal edilecek işlem yok.");
  } else if (text == "/ekle") {
    if (alN >= MAX_AL) {
      say("Alarm listesi dolu (" + String(MAX_AL) + "). Önce /sil ile birini sil.");
    } else {
      dialogState = DIALOG_WAIT_NAME;
      dialogLast = now;
      say("Alarm ismi? (örn. Sabah)\nVazgeçmek için /iptal");
    }
  } else if (text.startsWith("/alarmekle ")) {
    String arg = text.substring(11);
    int sp = arg.indexOf(' ');
    uint8_t h = 0, m = 0;
    bool ok = sp > 0 && parseTimeFlexible(arg.substring(0, sp), h, m);
    bool dolu = false;
    for (int i = 0; ok && i < alN; i++) if (alarms[i].h == h && alarms[i].m == m) dolu = true;
    if (!ok) say("Alarm eklenemedi.");
    else if (alN >= MAX_AL) say("Alarm listesi dolu. Önce /sil kullan.");
    else if (dolu) say("Bu saatte alarm var. En az 1 dk farklı bir saat seç.");
    else {
      addAlarmRaw(h, m, arg.substring(sp + 1));
      saveAlarms();
      say("Kaydedildi.\n" + listAlarms());
    }
  } else if (text == "/sil" || text.startsWith("/sil ")) {
    String arg = text.substring(4);
    arg.trim();
    int idx = allDigits(arg) ? arg.toInt() : 0;
    if (idx < 1 || idx > alN) {
      say("Geçersiz numara. Örnek: /sil 2 (liste için /liste)");
    } else {
      int k = idx - 1;
      String removed = hhmm(alarms[k].h, alarms[k].m) + " [" + alarms[k].label + "]";
      for (int j = k; j < alN - 1; j++) {
        alarms[j] = alarms[j + 1];
        lastFired[j] = lastFired[j + 1];
        todayRes[j] = todayRes[j + 1];
      }
      alN--;
      if (activeIdx == k) activeIdx = -1;
      else if (activeIdx > k) activeIdx--;
      saveAlarms();
      say("Silindi: " + removed + "\n" + listAlarms());
    }
  } else if (text == "/saat" || text.startsWith("/saat ")) {
    String arg = text.substring(5);
    arg.trim();
    arg.replace(",", " ");
    uint8_t th[8], tmn[8];
    int cnt = 0;
    String bad = "";
    int pos = 0;
    while (pos < (int)arg.length()) {
      int sp = arg.indexOf(' ', pos);
      String tok = (sp < 0) ? arg.substring(pos) : arg.substring(pos, sp);
      tok.trim();
      if (tok.length() > 0) {
        uint8_t h = 0, m = 0;
        if (cnt >= MAX_AL) { bad = "en fazla " + String(MAX_AL) + " alarm"; break; }
        if (!parseTimeFlexible(tok, h, m)) { bad = "\"" + tok + "\""; break; }
        th[cnt] = h;
        tmn[cnt] = m;
        cnt++;
      }
      if (sp < 0) break;
      pos = sp + 1;
    }
    if (bad.length() > 0 || cnt == 0) {
      String why = (cnt == 0 && bad.length() == 0) ? String("saat girilmedi") : ("hatalı: " + bad);
      say("Alarmlar değişmedi (" + why + "). Örnek: /saat 09:00 21:00");
    } else {
      alN = 0;
      activeIdx = -1;
      for (int i = 0; i < cnt; i++) addAlarmRaw(th[i], tmn[i], "Doz" + String(i + 1));
      saveAlarms();
      say("Kaydedildi.\n" + listAlarms());
    }
  } else if (text == "/ayarlar") {
    queueSend("Ayarlar", "owner", "ayar", "", "", "");   // butonları sunucu çiziyor
  } else if (text == "/wifi") {
    if (wcActive) {
      say("WiFi değişimi zaten sürüyor.");
    } else {
      dialogState = DIALOG_WAIT_WIFI_SSID;
      dialogLast = now;
      say("Yeni WiFi ağ adı (SSID)?\nVazgeçmek için /iptal");
    }
  } else if (text == "/esik" || text.startsWith("/esik ")) {
    String arg = text.substring(5);
    arg.trim();
    arg.toLowerCase();
    if (arg == "durum") {
      say("Eşik: " + String(ldrEsik) + "\nTaban: " + String(ldrBase) + "\nŞu an LDR: " + String(lastLdrVal));
    } else if (calActive) {
      say("Eşik ayarı zaten sürüyor. İptal için /iptal");
    } else if (st != BEKLE || snoozed || wcActive) {
      say("Alarm veya WiFi işlemi sırasında eşik ayarı yapılamaz.");
    } else {
      startCalibration();
    }
  } else if (text.startsWith("/debug")) {
    String arg = text.substring(6);
    arg.trim();
    arg.toLowerCase();
    if (text == "/debugtoggle") {
      debugMode = !debugMode;
      say(debugMode ? "Debug AÇILDI. Reboot'ta kapanır." : "Debug KAPATILDI.");
      if (debugMode) say(debugInfo());
    } else if (arg == "on") {
      debugMode = true;
      say("Debug AÇILDI. Reboot'ta kapanır.");
      say(debugInfo());
    } else if (arg == "off") {
      debugMode = false;
      say("Debug KAPATILDI.");
    } else {
      say("Kullanım: /debug on veya /debug off");
    }
  } else {
    say("Bilinmeyen komut. /help yaz.");
  }
}

// ===================== açılış / banner =====================

void printBanner() {
  Serial.println();
  Serial.println(R"BANNER( __  __          _ _ ____        _   
|  \/  | ___  __| (_| __ )  ___ | |_ 
| |\/| |/ _ \/ _` | |  _ \ / _ \| __|
| |  | |  __/ (_| | | |_) | (_) | |_ 
|_|  |_|\___|\__,_|_|____/ \___/ \__|)BANNER");
  Serial.println("  Akilli Ilac Alarmi  v" FW_VERSION);
  Serial.println("  Kart   : " BOARD_NAME);
  Serial.println("  Sunucu : " SERVER_URL);
  Serial.println("  Derleme: " __DATE__ " " __TIME__);
  Serial.println("----------------------------------------");
}

String welcomeText() {
  String m = "MediBot v" FW_VERSION " hazır!\n";
  m += "Kart: " BOARD_NAME "\n";
  m += "Alarmlar: " + alarmsToString() + "\n";
  m += "Komutlar için /help";
  return m;
}
void printBootStats() {
  uint32_t sketch   = ESP.getSketchSize();
  uint32_t appTotal = sketch + ESP.getFreeSketchSpace();
  uint32_t chip     = ESP.getFlashChipSize();
  uint32_t heapTot  = ESP.getHeapSize();
  uint32_t heapFree = ESP.getFreeHeap();
  uint32_t heapUsed = heapTot - heapFree;

  Serial.println("---------- Bellek (acilis) ----------");
  Serial.printf("Flash program : %u / %u KB (%%%.1f)\n", sketch / 1024, appTotal / 1024, appTotal ? sketch * 100.0 / appTotal : 0.0);
  Serial.printf("Flash cip     : %u KB toplam\n", chip / 1024);
  Serial.printf("RAM (heap)    : %u / %u KB kullaniliyor (%%%.1f)\n", heapUsed / 1024, heapTot / 1024, heapTot ? heapUsed * 100.0 / heapTot : 0.0);
  Serial.printf("RAM bos       : %u KB (en dusuk: %u KB)\n", heapFree / 1024, ESP.getMinFreeHeap() / 1024);
  Serial.println("-------------------------------------");
}

void serialCodeTick() {
  static String lastShown = "";
  static bool shownPaired = false;
  static uint32_t lastRepeat = 0;

  // LCD olmayan kurulumlarda kod kaybolmasın: eşleşme yoksa 45 sn'de bir tekrar yaz.
  if (!srvPaired && srvCode.length() > 0 && millis() - lastRepeat > 45000) {
    lastRepeat = millis();
    lastShown = "";
  }
  if (srvConflict && lastShown != "#conflict") {
    lastShown = "#conflict";
    Serial.println("BAGLAN: bu cihaz sunucuda zaten kayitli, Telegram'dan /ayril yazin.");
    return;
  }
  if (!srvPaired && srvCode.length() > 0) {
    if (srvCode != lastShown) {
      lastShown = srvCode;
      shownPaired = false;
      Serial.println("=====================================");
      Serial.println("BAGLAN KODU: " + srvCode);
      Serial.println("Telegram'dan yazin: /baglan " + srvCode);
      Serial.println("=====================================");
    }
  } else if (srvPaired && !shownPaired) {
    shownPaired = true;
    lastShown = "";
    Serial.println("Cihaz Telegram hesabina baglandi.");
  }
}
// ===================== SETUP (cihaz ilk açılırken bir kere çalışır) =====================

void setup() {
  Serial.begin(115200);
  delay(200);
  printBanner();

  pinMode(PIN_BLUE, OUTPUT);
  pinMode(PIN_RED, OUTPUT);
  pinMode(PIN_BUZ, OUTPUT);
  pinMode(PIN_BTN, INPUT_PULLUP);
  digitalWrite(PIN_BLUE, LOW);
  digitalWrite(PIN_RED, LOW);
  digitalWrite(PIN_BUZ, LOW);

  analogReadResolution(12);

  // karşılama ekranı, hoş geldin dostum
  lcd.init();
  lcd.backlight();
  batIkonYukle();
  lcdLine(0, String(FW_NAME) + " v" FW_VERSION);
  lcdLine(1, "Hosgeldiniz");
  delay(1800);

  prefs.begin("ilac", false);

  serverUrl = prefs.getString("srv_url", SERVER_URL);
  regKey = prefs.getString("reg_key", REG_KEY);

  // cihaz kimliğim: mac adresinden çıkıyor, her kartta farklı olur (MB-XXXXXXXXXXXX)
  uint64_t mac = ESP.getEfuseMac();
  char idbuf[24];
  snprintf(idbuf, sizeof(idbuf), "MB-%04X%08X", (unsigned)((mac >> 32) & 0xFFFF), (unsigned)(mac & 0xFFFFFFFF));
  devId = String(idbuf);
  devKey = prefs.getString("dkey", "");   // daha önce sunucuya kayıt olduysam anahtarım burada

  loadAlarms();
  batGuncelle();
  lastTaken = prefs.getString("son", "-");
  ldrEsik = constrain(prefs.getInt("esik", LDR_ESIK_VARSAYILAN), 50, 3000);

  String savedSSID = prefs.getString("ssid", "");
  String savedPass = prefs.getString("pass", "");
  // Kurulumda yanlis sifre girildiyse bu bayrak set edilir. Bu durumda
  // secrets.h'daki varsayilan bilgiye DONME; dogrudan kurulum moduna gir.
  // Aksi halde yanlis sifre, derlenmis dogru sifre sayesinde "basarili" gorunur.
  bool provFailedBefore = prefs.getBool("prov_fail", false);

  if (provFailedBefore) {
    wifiSSID = "";
    wifiPass = "";
  } else {
    wifiSSID = (savedSSID.length() > 0) ? savedSSID : String(WIFI_SSID);
    wifiPass = (savedPass.length() > 0) ? savedPass : String(WIFI_PASS);

    if (savedSSID.length() == 0) {
      wifiSSID = String(WIFI_SSID);
      wifiPass = String(WIFI_PASS);
    }
  }

  // adım 1: wi-fi (once secrets.h'daki varsayilan bilgiler denenir)
  lcdLine(0, "1/4 WiFi");
  bool online = false;
  if (!provFailedBefore) {
    online = bootWifi(15000);
  }
  lcdLine(1, online ? "WiFi: OK" : "WiFi: YOK");
  Serial.println(online ? "WiFi: OK" : "WiFi: YOK");
  delay(500);

  if (!online) {
    startProvisioningMode();
  }

  // adım 2: saat (internetten alıyorum)
  lcdLine(0, "2/4 Saat");
  bool timeSet = false;
  if (online) {
    configTime(UTC_OFFSET_SN, 0, "pool.ntp.org", "time.google.com");
    ntpConfigured = true;
    struct tm tt;
    unsigned long t0 = millis();
    while (!(timeSet = getLocalTime(&tt, 0)) && millis() - t0 < 10000) {
      lcdLine(1, "Esitleniyor...");
      delay(250);
    }
  }
  lcdLine(1, timeSet ? "Saat: OK" : "Saat: YOK");
  delay(500);

  // adım 3: ışık sensörü
  lcdLine(0, "3/4 LDR");
  lcdLine(1, "Olculuyor...");
  delay(500);
  ldrBase = ldrOku();
  lastLdrVal = ldrBase;
  lcdLine(1, "T" + String(ldrBase) + " E" + String(ldrEsik));
  delay(700);

  // adım 4: bilgisayardaki sunucuya selam veriyorum
  lcdLine(0, "4/4 Sunucu");
  bool srvOk = false;
  if (online) {
    lcdLine(1, "Baglaniyor...");
    srvOk = (devKey.length() > 0) ? srvPoll() : srvRegister();   // tanışıksak komut sor, değilsek kayıt ol
  }
  lcdLine(1, srvOk ? "Sunucu: OK" : (online ? "Sunucu: YOK" : "Cevrimdisi"));
  delay(700);
  if (srvOk && !srvPaired && srvCode.length() > 0) {
    // cihaz henüz kimseye bağlı değil. kodu ekranda göster ki telegramdan /baglan yazsın
    lcdLine(0, "BAGLAN KODU");
    lcdLine(1, srvCode);
    delay(2500);
  }
  srvOnline = srvOk;
  srvNextAt = millis() + POLL_MS;

  wifiWasUp = online;
  wifiDownSince = online ? 0 : millis();
  wifiLastTry = millis();

  Serial.println("Hazir. Alarmlar: " + alarmsToString());
  printBootStats();
}

// ===================== LOOP (sonsuza kadar dönen kısım) =====================

void loop() {
  unsigned long now = millis();

  // Provisioning sirasinda Wi-Fi baglantisi basarisiz olduysa (ornegin yanlis
  // sifre) kisa sure sonra yeniden baslat. Boylece cihaz tekrar kurulum moduna
  // girer ve kullanici dogru sifreyle yeniden deneyebilir.
  if (provActive && provFailAt > 0 && now - provFailAt > 2500) {
    Serial.println("Kurulum modu yeniden baslatiliyor...");
    delay(200);
    ESP.restart();
  }
  struct tm t;
  bool timeOk = (time(nullptr) > 1600000000) && getLocalTime(&t, 0);

  // gün değişince /bugun listesini sıfırlıyorum
  if (timeOk && t.tm_yday != todayYday) {
    todayYday = t.tm_yday;
    for (int i = 0; i < MAX_AL; i++) todayRes[i] = 0;
  }

  // wi-fi koptuysa tekrar bağlanmaya çalışıyorum (bloklamadan)
  // provisioning acikken WiFi.begin cagirmak provisioning'i bozuyor, o yuzden atla
  if (!wcActive && !provActive) {
    if (WiFi.status() != WL_CONNECTED) {
      if (wifiWasUp) { wifiWasUp = false; wifiDownSince = now; }
      if (now - wifiLastTry > WIFI_RETRY_MS) {
        wifiLastTry = now;
        WiFi.disconnect();
        WiFi.begin(wifiSSID.c_str(), wifiPass.c_str());
      }
    } else {
      if (!wifiWasUp) {
        wifiWasUp = true;
        unsigned long downFor = (wifiDownSince > 0) ? (now - wifiDownSince) : 0;
        wifiDownSince = 0;
        if (downFor > 30000) say("WiFi geri bağlandı (" + String(downFor / 60000) + " dk kesinti).");
      }
      if (!ntpConfigured) {
        configTime(UTC_OFFSET_SN, 0, "pool.ntp.org", "time.google.com");
        ntpConfigured = true;
      }
    }
  }
  wifiChangeTick(now);

  // alarm saati geldi mi diye saniyede bir bakıyorum
  if (timeOk && now - lastAlarmCheck >= 1000) {
    lastAlarmCheck = now;
    checkAlarms(t);
  }

  // Butona uzun basma (3 sn) kontrolü -> Kurulum Moduna gir
  if (digitalRead(PIN_BTN) == LOW) {
    if (btnPressStart == 0) {
      btnPressStart = now;
      btnHandled = false;
    } else if (!btnHandled && (now - btnPressStart > 3000)) {
      btnHandled = true;
      Serial.println("Butona 3 saniye basildi -> Kurulum Modu baslatiliyor...");
      startProvisioningMode();
    }
  } else {
    btnPressStart = 0;
    btnHandled = false;
  }

  // erteleme süresi bitti, tekrar çal
  if (snoozed && st == BEKLE && now > snoozeAt) {
    startAlarm(activeLabel, activeIdx);
  }

  // pili 2 sn'de bir okumak yeter
  if (now - lastBatRead >= 2000) {
    lastBatRead = now;
    batGuncelle();
  }

  // ışık sensörünü 100 ms'de bir okuyorum
  if (now - lastLdrRead > 100) {
    lastLdrRead = now;
    lastLdrVal = ldrOku();
    if (calActive && now - calPhaseStart >= CAL_SETTLE_MS) {
      calSum += lastLdrVal;
      calCnt++;
    }
  }
  bool acik = abs(lastLdrVal - ldrBase) > ldrEsik;

  // taban değer ortam ışığına yavaş yavaş alışıyor (sadece kutu kapalıyken ve alarm çalmıyorken)
  if (!calActive && st != ALARM && now - lastAdapt >= 1000) {
    lastAdapt = now;
    int dv = lastLdrVal - ldrBase;
    if (abs(dv) < ldrEsik / 2) ldrBase += dv / 16;
  }

  if (st == ALARM) {
    if (acik && !wasOpen) openSince = now;
    if (!acik) openSince = 0;
  } else {
    openSince = 0;
  }
  wasOpen = acik;

  bool acikYeterli = openSince != 0 && (now - openSince >= ACIK_SURE_MS);

  // asıl iş burada: durum makinesi + LED + buzzer
  switch (st) {
    case BEKLE:
      if (calActive) digitalWrite(PIN_BLUE, (now / 150) % 2);
      else digitalWrite(PIN_BLUE, WiFi.status() == WL_CONNECTED);
      digitalWrite(PIN_RED, LOW);
      digitalWrite(PIN_BUZ, now < beepUntil);
      break;

    case ALARM:
      digitalWrite(PIN_BLUE, LOW);
      digitalWrite(PIN_RED, (now / 400) % 2);
      digitalWrite(PIN_BUZ, (now % 1000) < 150);
      if (acikYeterli) {
        markTaken();
      } else if (now - stStart > KACIRMA_MS) {
        markMissed(true);
      }
      break;

    case ALINDI:
      digitalWrite(PIN_RED, LOW);
      digitalWrite(PIN_BUZ, LOW);
      digitalWrite(PIN_BLUE, (now / 200) % 2);
      if (now - stStart > 30000) st = BEKLE;
      break;

    case KACIRILDI:
      digitalWrite(PIN_BLUE, LOW);
      digitalWrite(PIN_RED, HIGH);
      digitalWrite(PIN_BUZ, LOW);
      if (now - stStart > 60000) st = BEKLE;
      break;
  }

  // eşik ayarı işleyişi + diyalog unutulursa zaman aşımı
  calTick(now);
  if (dialogState != DIALOG_NONE && now - dialogLast > DIALOG_TIMEOUT_MS) {
    dialogState = DIALOG_NONE;
    say("İşlem zaman aşımına uğradı, iptal edildi.");
  }

  // ekran (500 ms'de bir yeniliyorum)
  if (now - lastLcd > 500) {
    lastLcd = now;
    char b[17];
    // pil varsa saniyeyi atiyorum, yoksa 16 karaktere sigmiyor
    if (batYuzde >= 0) {
      if (timeOk) sprintf(b, "%02d:%02d", t.tm_hour, t.tm_min);
      else sprintf(b, "--:--");
    } else {
      if (timeOk) sprintf(b, "%02d:%02d:%02d", t.tm_hour, t.tm_min, t.tm_sec);
      else sprintf(b, "--:--:--");
    }
    // NoNet = wi-fi yok, NoSv = wi-fi var ama sunucuya ulaşamıyorum
    const char *ag = WiFi.status() != WL_CONNECTED ? "NoNet" : (srvOnline ? "WiFi" : "NoSv");
    String l0 = String(b);
    if (batYuzde >= 0) {
      l0 += " " + String(ag);
      while (l0.length() < 11) l0 += ' ';
      l0 += batYazi();
    } else {
      l0 += (strlen(ag) == 5 ? " " : "  ") + String(ag);
    }
    String l1 = "";

    if (provActive && st != ALARM) {
      l0 = "PROV: " + devId;
      l1 = "PoP: " + provPoP;
    } else if (calActive) {
      unsigned long el = now - calPhaseStart;
      long left = (long)CAL_PHASE_MS - (long)el;
      if (left < 0) left = 0;
      int rem = (int)((left + 999) / 1000);
      l0 = (calPhase == 0) ? "KUTUYU KAPAT " : "KUTUYU AC    ";
      l0 += (rem < 10 ? " " : "") + String(rem);
      l1 = "Tur " + String(calRound + 1) + "/" + String(CAL_ROUNDS) + (el < CAL_SETTLE_MS ? " hazirlan" : " olcum");
    } else if (st == ALARM) {
      long left = (long)KACIRMA_MS - (long)(now - stStart);
      if (left < 0) left = 0;
      int kal = (int)((left + 59999) / 60000);
      l0 = "ILAC ZAMANI!";
      l1 = activeLabel.substring(0, 10) + " " + String(kal) + "dk";
    } else if (wcActive) {
      if (wcReverting) l1 = "Eski aga donuluy";
      else l1 = "Yeni ag " + String(wcAttempt + 1) + "/3";
    } else if (st == BEKLE && srvConflict) {
      l0 = "SUNUCUDA KAYITLI";
      l1 = "Telegram: /ayril";
    } else if (st == BEKLE && !srvPaired && srvCode.length() > 0) {
      // henüz kimseye bağlı değilim, kodu gösteriyorum (3 sn'de bir iki şekil değişiyor)
      l0 = "BAGLAN KODU";
      if ((now / 3000) % 2 == 1) l1 = "/baglan " + srvCode;
      else l1 = srvCode;
    } else if (debugMode) {
      static int debugPage = 0;
      static unsigned long debugPageAt = 0;
      if (now - debugPageAt > 2000) {
        debugPageAt = now;
        debugPage = (debugPage + 1) % 4;
      }
      switch (debugPage) {
        case 0: l1 = "Heap:" + String(ESP.getFreeHeap() / 1024) + "KB"; break;
        case 1: l1 = "RSSI:" + String(WiFi.RSSI()) + "dBm"; break;
        case 2: l1 = "L" + String(lastLdrVal) + " B" + String(ldrBase) + " E" + String(ldrEsik); break;
        case 3: l1 = "St:" + String((int)st) + " Sur:" FW_VERSION; break;
      }
    } else {
      switch (st) {
        case BEKLE:
          if (batAz && (now / 2000) % 2 == 1) l1 = "PIL AZ! SARJ ET";
          else if (timeOk && (now / 3000) % 2 == 1) l1 = nextAlarmText(t);
          else l1 = "Son:" + lastTaken;
          break;
        case ALINDI:    l1 = "ALINDI OK"; break;
        case KACIRILDI: l1 = "DOZ KACIRILDI"; break;
        default: break;
      }
    }
    lcdLine(0, l0);
    lcdLine(1, l1);
  }

  // sunucu ile konuşma zamanı geldiyse konuş (komut çek, bekleyen mesajları yolla)
  // seri porttan hizli teshis komutlari (batarya / durum / kurulum)
  if (Serial.available()) {
    String sc = Serial.readStringUntil('\n');
    sc.trim();
    if (sc.equalsIgnoreCase("batarya") || sc.equalsIgnoreCase("bat")) {
      batGuncelle();
      if (batYuzde < 0) Serial.println("Pil: YOK (pin " + String(batOkuVolt(), 2) + " V)");
      else Serial.println("Pil: %" + String(batYuzde) + " (" + String(batV, 2) + " V)");
    } else if (sc.equalsIgnoreCase("durum")) {
      Serial.println("FW: " FW_VERSION " / " BOARD_NAME);
      Serial.println("WiFi: " + String(WiFi.status() == WL_CONNECTED ? "OK" : "YOK"));
      Serial.println("Pil: " + (batYuzde < 0 ? String("YOK") : String(batYuzde) + "% " + String(batV, 2) + " V"));
    } else if (sc.equalsIgnoreCase("kurulum") || sc.equalsIgnoreCase("prov")) {
      Serial.println("Seri komut -> Kurulum Modu baslatiliyor...");
      startProvisioningMode();
    }
  }

  serverTick(now);
  serialCodeTick();
}
