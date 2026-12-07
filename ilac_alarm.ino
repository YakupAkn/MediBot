/*
  MediBot:
  merhaba dostum, demek kodu okumaya geldin gel sana yardım edeyim benimle gel
  Surum: 1.5.38
  ---------------------------------------------------------------------------
  iki kart destekliyoruz:
    - Deneyap Kart 1A v2
    - ESP32 DevKit (30/38 pin, WROOM-32)

  bunları indirmezsen muhtemelen çalışmaz, ben indirdiğim için bilmyorum :/
    - UniversalTelegramBot (Brian Lough)
    - ArduinoJson (v6 veya v7)
    - LiquidCrystal I2C (Frank de Brabander)

  knki tek yapman gereken istediğini yorum satırından çıkarmak iki kart ile kullanmaya çalışırsan program patlamasın diye hata kontrolü ekledim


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

  NOT: Kimlik bilgileri secrets.h dosyasinda tutulur.

  SURUM NOTLARI 1.5.38
  evet bu kadar ilerledim 1.4 e kadar 1.2 --> 1.3 diye gittim 1.4 de ise 1.4.2 --> 1.4.3 e geçtim ve son olarak küçük kısımlar için ise çift hane.
  -------------------
  - Dakika kaybi hatasi duzeltildi (parseTimeFlexible)
  - WiFi islemleri artik bloklamiyor (alarm/LED/buzzer WiFi yokken calisir)
  - /ayarlar -> WiFi degistirme (3 deneme: 5/15/30 sn, basarisizsa eski aga don)
  - /esik: Telegram'dan LDR esik kalibrasyonu (2 durum x 15 sn x 3 tur = 90 sn)
  - Alarm mesajinda butonlar, komut menusu, durumlu /bugun
  - Debug sayfalari ve /debug bilgisi calisiyor
  - Diyalog zaman asimi, /saat dogrulama, slot kontrolu
  - Acilista bekleyen eski Telegram komutlari yok sayilir
  - Hata kontrolü geliştirildi
*/

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h>
#include <ArduinoJson.h>
#include <LiquidCrystal_I2C.h>
#include <Preferences.h>
#include <Wire.h>
#include <time.h>

#include "secrets.h"

#define FW_NAME    "MediBot"
#define FW_VERSION "1.5.38"

// kartı burdan seçicen
//#define BOARD_DENEYAP_1A_V2
#define BOARD_ESP32_DEVKIT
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
  #define LDR_ESIK_VARSAYILAN  500
#elif defined(BOARD_ESP32_DEVKIT)
  #define BOARD_NAME "ESP32 DevKit"
  #define PIN_LDR   34
  #define PIN_BLUE  25
  #define PIN_RED   26
  #define PIN_BUZ   27
  #define LDR_ESIK_VARSAYILAN  800
#else
  #error "bu sefer kartı seçmedin... senle çok işimiz var bence"
#endif

#define LCD_ADDR 0x27

// ayarlar burda istersen oyna ama sakın bozma
const unsigned long ACIK_SURE_MS   = 1500;
const unsigned long KACIRMA_MS     = 15UL * 60000;
const unsigned long ERTELE_MS      = 10UL * 60000;
const unsigned long BOT_ARALIK_MS  = 2000;
const unsigned long ALARM_GRACE_S  = 120;
const long  UTC_OFFSET_SN          = 3 * 3600;
const int   MAX_AL                 = 8;

// wi-fi düz şekilde
const unsigned long WIFI_RETRY_MS   = 20000;                    // kopunca yeniden deneme süresi
const unsigned long WC_WINDOW_MS[3] = {5000, 15000, 30000};     // yeni ag deneme pencereleri
const unsigned long WC_REVERT_MS    = 20000;                    // eski aga donus suresi

// Esik kalibrasyonu: 2 durum x 15 sn x 3 tur = 90 sn
const unsigned long CAL_PHASE_MS  = 15000;
const unsigned long CAL_SETTLE_MS = 5000;   // her fazin ilk 5 sn'si hazirlik (olcum yok)
const int           CAL_ROUNDS    = 3;
const int           CAL_MIN_DIFF  = 200;    // acik/kapali farki bundan azsa kaydetme

const unsigned long DIALOG_TIMEOUT_MS = 120000;

// Telegram için butonlar
const char KB_ALARM[] =
  "[[{\"text\":\"Aldım\",\"callback_data\":\"/aldim\"},"
  "{\"text\":\"10 dk ertele\",\"callback_data\":\"/ertele\"}]]";

const char KB_AYAR[] =
  "[[{\"text\":\"WiFi ağı\",\"callback_data\":\"/wifi\"}],"
  "[{\"text\":\"Eşik ayarı\",\"callback_data\":\"/esik\"}],"
  "[{\"text\":\"Debug aç/kapat\",\"callback_data\":\"/debugtoggle\"}]]";

// NESNELER
WiFiClientSecure secured;
UniversalTelegramBot bot(BOT_TOKEN, secured);
LiquidCrystal_I2C lcd(LCD_ADDR, 16, 2);
Preferences prefs;

String OWNER = String(CHAT_ID);

//alarm burdaaa
struct Alarm {
  uint8_t h;
  uint8_t m;
  char label[16];
};

Alarm alarms[MAX_AL];
int alN = 0;
uint32_t lastFired[MAX_AL] = {0};
uint8_t todayRes[MAX_AL] = {0};   // 0=yok, 1=alindi, 2=kacirildi
int todayYday = -1;

enum State { BEKLE, ALARM, ALINDI, KACIRILDI };
State st = BEKLE;

int ldrBase = 0;
int ldrEsik = LDR_ESIK_VARSAYILAN;
int lastLdrVal = 0;
unsigned long openSince = 0;
unsigned long stStart = 0;
unsigned long lastBot = 0, lastLcd = 0, lastLdrRead = 0, lastAlarmCheck = 0, lastAdapt = 0;
unsigned long beepUntil = 0;
bool snoozed = false;
unsigned long snoozeAt = 0;
bool wasOpen = false;
int activeIdx = -1;
String activeLabel = "Doz";

bool ntpConfigured = false;
bool readyAnnounced = false;
bool cmdsSet = false;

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
int calPhase = 0;                 // 0 = KAPALI, 1 = ACIK
unsigned long calPhaseStart = 0;
unsigned long calLastEdit = 0;
long calSum = 0;
int calCnt = 0;
int calClosed[3] = {0, 0, 0};
int calOpen[3] = {0, 0, 0};
long calMsgId = 0;

// tabikide bu benim için hata ayıklama için
bool debugMode = false;

// bildirimler
void cancelCalibration(const String &why);
void onFirstOnline();
String listAlarms();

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
  String s = "📋 Alarmlar:\n";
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

// Butonlu mesaj, mesaj duzenleme ve komut menusu icin kutuphaneden bagimsiz
// kucuk bir HTTPS yardimcisi. Normal mesajlar kutuphane ile gider.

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

String tgCall(const String &method, const String &json) {
  if (WiFi.status() != WL_CONNECTED) return "";
  if (!secured.connect("api.telegram.org", 443)) return "";
  String req = String("POST /bot") + BOT_TOKEN + "/" + method + " HTTP/1.1\r\n";
  req += "Host: api.telegram.org\r\n";
  req += "Content-Type: application/json\r\n";
  req += "Connection: close\r\n";
  req += "Content-Length: " + String(json.length()) + "\r\n\r\n";
  req += json;
  secured.print(req);
  String resp;
  unsigned long t0 = millis();
  while ((secured.connected() || secured.available()) && millis() - t0 < 6000) {
    while (secured.available()) resp += (char)secured.read();
    delay(2);
  }
  secured.stop();
  return resp;
}

// Doner: 0 = basarisiz, -1 = gitti ama id okunamadi, >0 = message_id
long tgSendKb(const String &chat, const String &text, const String &kb) {
  String j = "{\"chat_id\":\"" + chat + "\",\"text\":\"" + jsonEscape(text) + "\"";
  if (kb.length() > 0) j += ",\"reply_markup\":{\"inline_keyboard\":" + kb + "}";
  j += "}";
  String r = tgCall("sendMessage", j);
  if (r.indexOf("\"ok\":true") < 0) return 0;
  int p = r.indexOf("\"message_id\":");
  if (p < 0) return -1;
  long id = r.substring(p + 13).toInt();
  return (id > 0) ? id : -1;
}

bool tgEdit(const String &chat, long msgId, const String &text) {
  String j = "{\"chat_id\":\"" + chat + "\",\"message_id\":" + String(msgId) +
             ",\"text\":\"" + jsonEscape(text) + "\"}";
  String r = tgCall("editMessageText", j);
  return r.indexOf("\"ok\":true") >= 0;
}

void ackCallback(const String &queryId) {
  if (queryId.length() == 0) return;
  tgCall("answerCallbackQuery", "{\"callback_query_id\":\"" + queryId + "\"}");
}

void setBotCommands() {
  if (cmdsSet) return;
  String j =
    "{\"commands\":["
    "{\"command\":\"aldim\",\"description\":\"İlacı aldım olarak işaretle\"},"
    "{\"command\":\"ertele\",\"description\":\"Alarmı 10 dk ertele\"},"
    "{\"command\":\"durum\",\"description\":\"Durum özeti\"},"
    "{\"command\":\"bugun\",\"description\":\"Bugünün alarmları\"},"
    "{\"command\":\"liste\",\"description\":\"Alarm listesi\"},"
    "{\"command\":\"ekle\",\"description\":\"Alarm ekle (adım adım)\"},"
    "{\"command\":\"sil\",\"description\":\"Alarm sil, örn. /sil 2\"},"
    "{\"command\":\"saat\",\"description\":\"Tüm alarmları ayarla\"},"
    "{\"command\":\"ayarlar\",\"description\":\"WiFi, eşik, debug\"},"
    "{\"command\":\"esik\",\"description\":\"LDR eşik ayarı (90 sn)\"},"
    "{\"command\":\"iptal\",\"description\":\"Açık işlemi iptal et\"},"
    "{\"command\":\"help\",\"description\":\"Yardım\"}"
    "]}";
  String r = tgCall("setMyCommands", j);
  if (r.indexOf("\"ok\":true") >= 0) cmdsSet = true;
}

bool sendMsg(const String &chat, const String &text) {
  if (WiFi.status() != WL_CONNECTED) return false;
  return bot.sendMessage(chat, text, "");
}

void notifyAll(const String &msg) {
  sendMsg(OWNER, msg);
  if (String(YAKIN_CHAT_ID).length() > 0) sendMsg(String(YAKIN_CHAT_ID), msg);
}

void notifyAlarm(const String &msgOwner, const String &msgYakin) {
  if (WiFi.status() != WL_CONNECTED) return;
  long id = tgSendKb(OWNER, msgOwner, String(KB_ALARM));
  if (id == 0) sendMsg(OWNER, msgOwner);   // butonlu gitmezse duz mesaj
  if (String(YAKIN_CHAT_ID).length() > 0) sendMsg(String(YAKIN_CHAT_ID), msgYakin);
}

// ===================== DURUM GECISLERI =====================

void startAlarm(const String &label, int idx) {
  if (calActive) cancelCalibration("Alarm zamanı geldi.");
  st = ALARM;
  stStart = millis();
  snoozed = false;
  openSince = 0;
  activeIdx = idx;
  activeLabel = (label.length() > 0) ? label : "Doz";
  String owner = "💊 İlaç zamanı! (" + activeLabel + ")\nKutuyu aç ya da butona bas.";
  String yakin = "💊 İlaç zamanı (" + activeLabel + ")";
  notifyAlarm(owner, yakin);
}

void markTaken() {
  lastTaken = nowStamp();
  prefs.putString("son", lastTaken);
  if (activeIdx >= 0 && activeIdx < alN) todayRes[activeIdx] = 1;
  st = ALINDI;
  stStart = millis();
  snoozed = false;
  notifyAll("✅ İlaç alındı: " + lastTaken);
}

void snoozeAlarm() {
  st = BEKLE;
  snoozed = true;
  snoozeAt = millis() + ERTELE_MS;
  openSince = 0;
  sendMsg(OWNER, "⏰ 10 dk ertelendi. (" + activeLabel + ")");
}

void markMissed(bool timeout) {
  st = KACIRILDI;
  stStart = millis();
  snoozed = false;
  if (activeIdx >= 0 && activeIdx < alN) todayRes[activeIdx] = 2;
  String m = "⚠️ Doz KAÇIRILDI! (" + activeLabel + ")";
  if (timeout) m += "\n15 dk içinde ilaç alınmadı.";
  notifyAll(m);
}

// Yeni alarm gelirken eskisi hala cevapsizsa kacirildi say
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
  if (nowT < 1600000000) return;   // saat henuz senkron degil
  for (int i = 0; i < alN; i++) {
    time_t base = alarmTargetEpoch(alarms[i], t);
    if (base <= 0) continue;
    for (int d = 0; d < 2; d++) {   // bugun ve dun (gece yarisi kenari)
      time_t tgt = base - (time_t)d * 86400;
      long diff = (long)(nowT - tgt);
      if (diff < 0 || diff > (long)ALARM_GRACE_S) continue;
      if (lastFired[i] == (uint32_t)tgt) continue;
      // ayni saatteki tum alarmlari tek seferde isaretle (cift mesaj olmasin)
      for (int j = 0; j < alN; j++) {
        if (alarms[j].h == alarms[i].h && alarms[j].m == alarms[i].m) lastFired[j] = (uint32_t)tgt;
      }
      abandonCurrent();
      startAlarm(String(alarms[i].label), i);
      return;
    }
  }
}

// ===================== WiFi (bloklamayan) =====================

// Sadece acilista: en fazla timeoutMs bekler, LCD'de sure gosterir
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
  sendMsg(OWNER, "🔄 \"" + ssid + "\" ağına bağlanılıyor (3 deneme: 5, 15, 30 sn).\n"
                 "Cihaz kısa süre çevrimdışı kalır, sonuç buraya gelecek.\n"
                 "⚠️ Şifreni yazdığın mesajı sohbetten silmeyi unutma.");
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
      sendMsg(OWNER, "✅ Yeni ağa bağlandı: " + wifiSSID);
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
      sendMsg(OWNER, "❌ Yeni ağa bağlanılamadı (3 deneme). Eski ağa dönüldü: " + wifiSSID);
    } else if (now - wcStart > WC_REVERT_MS) {
      wcActive = false;
      wifiWasUp = false;
      wifiDownSince = now;
      wifiLastTry = now;
    }
  }
}

// ===================== ESIK KALIBRASYONU =====================

String calText(unsigned long el) {
  long left = (long)CAL_PHASE_MS - (long)el;
  if (left < 0) left = 0;
  String m = "🎚 Eşik ayarı\n";
  m += "Tur " + String(calRound + 1) + "/" + String(CAL_ROUNDS) + "\n";
  m += (calPhase == 0) ? "👉 KUTUYU KAPAT" : "👉 KUTUYU AÇ";
  m += "\nKalan: " + String((left + 999) / 1000) + " sn";
  if (el < CAL_SETTLE_MS) m += " (hazırlan, ölçüm birazdan başlar)";
  else m += " (ölçülüyor)";
  return m;
}

void calUpdateMsg(unsigned long el) {
  if (calMsgId > 0) tgEdit(OWNER, calMsgId, calText(el));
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
  calMsgId = tgSendKb(OWNER, calText(0), "");
  if (calMsgId == 0) sendMsg(OWNER, calText(0));
}

void cancelCalibration(const String &why) {
  calActive = false;
  calMsgId = 0;
  sendMsg(OWNER, "🚫 Eşik ayarı iptal edildi. " + why + " Eski değerler korundu.");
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
    m = "❌ Açık/kapalı farkı çok az (" + String(diff) + "). LDR kablosunu ve ışığı kontrol et.\n"
        "Eski değerler korundu. Tekrar: /esik";
  } else if (cSp > diff / 2 || oSp > diff / 2) {
    m = "❌ Ölçümler tutarsız (kapalı ±" + String(cSp) + ", açık ±" + String(oSp) + ").\n"
        "Kutuyu her turda tam aç/kapat. Eski değerler korundu. Tekrar: /esik";
  } else {
    int es = constrain(diff / 2, 100, 2000);
    ldrEsik = es;
    ldrBase = cAvg;
    prefs.putInt("esik", es);
    m = "✅ Eşik ayarı tamam\n";
    m += "Kapalı: " + String(cAvg) + "\nAçık: " + String(oAvg) + "\n";
    m += "Yeni eşik: " + String(es);
  }
  beepUntil = millis() + 250;
  if (calMsgId > 0) tgEdit(OWNER, calMsgId, m);
  else sendMsg(OWNER, m);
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

// ===================== TELEGRAM KOMUTLARI =====================

String helpText() {
  return String(
    "🤖 MediBot v" FW_VERSION "\n"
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
    "/help - Bu mesaj");
}

String debugInfo() {
  String m = "🐞 Debug\n";
  m += "Sürüm: " FW_VERSION " (" BOARD_NAME ")\n";
  m += "Uptime: " + String(millis() / 1000) + " sn\n";
  m += "Boş heap: " + String(ESP.getFreeHeap()) + " byte\n";
  m += "WiFi: " + WiFi.SSID() + " (" + String(WiFi.RSSI()) + " dBm)\n";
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
  String m = "📊 MediBot v" FW_VERSION "\n";
  m += "Son alım: " + lastTaken + "\n";
  m += "Alarmlar: " + alarmsToString() + "\n";
  switch (st) {
    case ALARM:     m += "Durum: 🔔 alarm çalıyor (" + activeLabel + ")"; break;
    case ALINDI:    m += "Durum: ✅ alındı"; break;
    case KACIRILDI: m += "Durum: ⚠️ kaçırıldı"; break;
    default:        m += snoozed ? "Durum: ⏰ ertelendi" : "Durum: ⏳ bekleniyor"; break;
  }
  m += "\nWiFi: ";
  m += (WiFi.status() == WL_CONNECTED) ? ("bağlı (" + String(WiFi.RSSI()) + " dBm)") : String("yok");
  m += "\nEşik: " + String(ldrEsik) + " (taban " + String(ldrBase) + ")";
  if (debugMode) m += "\n🐞 Debug açık";
  sendMsg(OWNER, m);
}

String todayText() {
  struct tm t;
  if (!getLocalTime(&t, 0)) return "⏳ Saat henüz alınamadı.";
  if (alN == 0) return "Bugün için alarm yok.";
  int nowM = t.tm_hour * 60 + t.tm_min;
  String s = "📅 Bugün:\n";
  for (int i = 0; i < alN; i++) {
    int am = alarms[i].h * 60 + alarms[i].m;
    String icon;
    if (st == ALARM && activeIdx == i) icon = "🔔";
    else if (todayRes[i] == 1) icon = "✅";
    else if (todayRes[i] == 2) icon = "⚠️";
    else if (am > nowM) icon = "⏳";
    else icon = "❔";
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
    sendMsg(OWNER, "🚫 İşlem iptal edildi.");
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
      sendMsg(OWNER, "💊 Kaç doz? (1-" + String(MAX_AL - alN) + ")");
      break;
    }
    case DIALOG_WAIT_COUNT: {
      int freeSlots = MAX_AL - alN;
      if (!allDigits(text)) {
        sendMsg(OWNER, "❌ Sayı gir. Örnek: 2 (1-" + String(freeSlots) + ")");
        return;
      }
      int c = text.toInt();
      if (c < 1 || c > freeSlots) {
        sendMsg(OWNER, "❌ 1-" + String(freeSlots) + " arası bir sayı gir. Boş yer: " + String(freeSlots));
        return;
      }
      dialogCount = (uint8_t)c;
      dialogCurrent = 0;
      dialogState = DIALOG_WAIT_TIME;
      sendMsg(OWNER, "⏰ 1. doz saati? (örn. 09:30 veya 9.30)");
      break;
    }
    case DIALOG_WAIT_TIME: {
      uint8_t h = 0, m = 0;
      if (!parseTimeFlexible(text, h, m)) {
        sendMsg(OWNER, "❌ Geçersiz saat. Örnek: 09:30");
        return;
      }
      dialogHours[dialogCurrent] = h;
      dialogMinutes[dialogCurrent] = m;
      dialogCurrent++;
      if (dialogCurrent < dialogCount) {
        sendMsg(OWNER, "⏰ " + String(dialogCurrent + 1) + ". doz saati? (örn. 09:30)");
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
        sendMsg(OWNER, "✅ Kaydedildi.\n" + listAlarms());
      }
      break;
    }
    case DIALOG_WAIT_WIFI_SSID: {
      if (text.length() == 0 || text.length() > 32) {
        sendMsg(OWNER, "❌ Ağ adı 1-32 karakter olmalı.");
        return;
      }
      dialogWifiSSID = text;
      dialogState = DIALOG_WAIT_WIFI_PASS;
      sendMsg(OWNER, "🔑 Ağ şifresi? (şifresiz ağ için - yaz)");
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

  // /komut@BotAdi -> /komut
  if (text.startsWith("/")) {
    int sp = text.indexOf(' ');
    String cmd = (sp < 0) ? text : text.substring(0, sp);
    String rest = (sp < 0) ? String("") : text.substring(sp);
    int at = cmd.indexOf('@');
    if (at > 0) text = cmd.substring(0, at) + rest;
  }

  // Diyalog acikken: normal metin diyaloga gider, komut gelirse diyalog kapanir ve komut calisir
  if (dialogState != DIALOG_NONE) {
    if (text.startsWith("/") && text != "/iptal") {
      dialogState = DIALOG_NONE;
    } else {
      handleDialogMessage(text);
      return;
    }
  }

  if (text == "/start" || text == "/help") {
    sendMsg(OWNER, helpText());
  } else if (text == "/aldim") {
    if (st == ALARM || st == KACIRILDI || (st == BEKLE && snoozed)) markTaken();
    else sendMsg(OWNER, "ℹ️ Şu an aktif alarm yok.");
  } else if (text == "/ertele") {
    if (st == ALARM) snoozeAlarm();
    else sendMsg(OWNER, "ℹ️ Şu an çalan alarm yok.");
  } else if (text == "/durum") {
    cmdDurum();
  } else if (text == "/liste") {
    sendMsg(OWNER, listAlarms());
  } else if (text == "/bugun") {
    sendMsg(OWNER, todayText());
  } else if (text == "/iptal") {
    if (calActive) cancelCalibration("");
    else sendMsg(OWNER, "ℹ️ İptal edilecek işlem yok.");
  } else if (text == "/ekle") {
    if (alN >= MAX_AL) {
      sendMsg(OWNER, "❌ Alarm listesi dolu (" + String(MAX_AL) + "). Önce /sil ile birini sil.");
    } else {
      dialogState = DIALOG_WAIT_NAME;
      dialogLast = now;
      sendMsg(OWNER, "✏️ Alarm ismi? (örn. Sabah)\nVazgeçmek için /iptal");
    }
  } else if (text == "/sil" || text.startsWith("/sil ")) {
    String arg = text.substring(4);
    arg.trim();
    int idx = allDigits(arg) ? arg.toInt() : 0;
    if (idx < 1 || idx > alN) {
      sendMsg(OWNER, "❌ Geçersiz numara. Örnek: /sil 2 (liste için /liste)");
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
      sendMsg(OWNER, "🗑 Silindi: " + removed + "\n" + listAlarms());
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
      sendMsg(OWNER, "❌ Alarmlar değişmedi (" + why + "). Örnek: /saat 09:00 21:00");
    } else {
      alN = 0;
      activeIdx = -1;
      for (int i = 0; i < cnt; i++) addAlarmRaw(th[i], tmn[i], "Doz" + String(i + 1));
      saveAlarms();
      sendMsg(OWNER, "✅ Kaydedildi.\n" + listAlarms());
    }
  } else if (text == "/ayarlar") {
    long id = tgSendKb(OWNER, "⚙️ Ayarlar", String(KB_AYAR));
    if (id == 0) sendMsg(OWNER, "⚙️ Ayarlar: /wifi (WiFi ağı), /esik (eşik ayarı), /debug on|off");
  } else if (text == "/wifi") {
    if (wcActive) {
      sendMsg(OWNER, "⏳ WiFi değişimi zaten sürüyor.");
    } else {
      dialogState = DIALOG_WAIT_WIFI_SSID;
      dialogLast = now;
      sendMsg(OWNER, "📶 Yeni WiFi ağ adı (SSID)?\nVazgeçmek için /iptal");
    }
  } else if (text == "/esik" || text.startsWith("/esik ")) {
    String arg = text.substring(5);
    arg.trim();
    arg.toLowerCase();
    if (arg == "durum") {
      sendMsg(OWNER, "🎚 Eşik: " + String(ldrEsik) + "\nTaban: " + String(ldrBase) + "\nŞu an LDR: " + String(lastLdrVal));
    } else if (calActive) {
      sendMsg(OWNER, "⏳ Eşik ayarı zaten sürüyor. İptal için /iptal");
    } else if (st != BEKLE || snoozed || wcActive) {
      sendMsg(OWNER, "❌ Alarm veya WiFi işlemi sırasında eşik ayarı yapılamaz.");
    } else {
      startCalibration();
    }
  } else if (text.startsWith("/debug")) {
    String arg = text.substring(6);
    arg.trim();
    arg.toLowerCase();
    if (text == "/debugtoggle") {
      debugMode = !debugMode;
      sendMsg(OWNER, debugMode ? "🐞 Debug AÇILDI. Reboot'ta kapanır." : "🐞 Debug KAPATILDI.");
      if (debugMode) sendMsg(OWNER, debugInfo());
    } else if (arg == "on") {
      debugMode = true;
      sendMsg(OWNER, "🐞 Debug AÇILDI. Reboot'ta kapanır.");
      sendMsg(OWNER, debugInfo());
    } else if (arg == "off") {
      debugMode = false;
      sendMsg(OWNER, "🐞 Debug KAPATILDI.");
    } else {
      sendMsg(OWNER, "Kullanım: /debug on veya /debug off");
    }
  } else {
    sendMsg(OWNER, "❓ Bilinmeyen komut. /help yaz.");
  }
}

void handleMessages() {
  int n = bot.getUpdates(bot.last_message_received + 1);
  while (n) {
    for (int i = 0; i < n; i++) {
      if (bot.messages[i].chat_id != OWNER) continue;
      if (bot.messages[i].type == "callback_query") ackCallback(bot.messages[i].query_id);
      handleText(bot.messages[i].text);
    }
    n = bot.getUpdates(bot.last_message_received + 1);
  }
}

// Acilista, cihaz kapaliyken birikmis eski komutlari calistirmadan atla
void flushPending() {
  for (int k = 0; k < 20; k++) {
    int n = bot.getUpdates(bot.last_message_received + 1);
    if (n == 0) break;
  }
}

// ===================== ACILIS / BANNER =====================

void printBanner() {
  Serial.println();
  Serial.println(R"BANNER( __  __          _ _ ____        _   
|  \/  | ___  __| (_| __ )  ___ | |_ 
| |\/| |/ _ \/ _` | |  _ \ / _ \| __|
| |  | |  __/ (_| | | |_) | (_) | |_ 
|_|  |_|\___|\__,_|_|____/ \___/ \__|)BANNER");
  Serial.println("  Akilli Ilac Alarmi  v" FW_VERSION);
  Serial.println("  Kart   : " BOARD_NAME);
  Serial.println("  Derleme: " __DATE__ " " __TIME__);
  Serial.println("----------------------------------------");
}

String welcomeText() {
  String m = "🤖 MediBot v" FW_VERSION " hazır!\n";
  m += "Kart: " BOARD_NAME "\n";
  m += "Alarmlar: " + alarmsToString() + "\n";
  m += "Komutlar için /help";
  return m;
}

// Ilk kez cevrimici olunca: NTP, eski komutlari at, komut menusu, karsilama
void onFirstOnline() {
  if (!ntpConfigured) {
    configTime(UTC_OFFSET_SN, 0, "pool.ntp.org", "time.google.com");
    ntpConfigured = true;
  }
  if (readyAnnounced) return;
  readyAnnounced = true;
  flushPending();
  setBotCommands();
  sendMsg(OWNER, welcomeText());
}

// ===================== SETUP =====================

void setup() {
  Serial.begin(115200);
  delay(200);
  printBanner();

  pinMode(PIN_BLUE, OUTPUT);
  pinMode(PIN_RED, OUTPUT);
  pinMode(PIN_BUZ, OUTPUT);
  digitalWrite(PIN_BLUE, LOW);
  digitalWrite(PIN_RED, LOW);
  digitalWrite(PIN_BUZ, LOW);

  analogReadResolution(12);

  // Karsilama ekrani
  lcd.init();
  lcd.backlight();
  lcdLine(0, String(FW_NAME) + " v" FW_VERSION);
  lcdLine(1, "Hosgeldiniz");
  delay(1800);

  prefs.begin("ilac", false);
  loadAlarms();
  lastTaken = prefs.getString("son", "-");
  ldrEsik = constrain(prefs.getInt("esik", LDR_ESIK_VARSAYILAN), 50, 3000);

  String savedSSID = prefs.getString("ssid", "");
  String savedPass = prefs.getString("pass", "");
  wifiSSID = (savedSSID.length() > 0) ? savedSSID : String(WIFI_SSID);
  wifiPass = (savedPass.length() > 0) ? savedPass : String(WIFI_PASS);

  // Adim 1: WiFi
  lcdLine(0, "1/4 WiFi");
  bool online = bootWifi(15000);
  lcdLine(1, online ? "WiFi: OK" : "WiFi: YOK");
  Serial.println(online ? "WiFi: OK" : "WiFi: YOK");
  delay(500);

#if USE_TELEGRAM_CERT
  secured.setCACert(TELEGRAM_CERTIFICATE_ROOT);
#else
  secured.setInsecure();
#endif

  // Adim 2: Saat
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

  // Adim 3: LDR
  lcdLine(0, "3/4 LDR");
  lcdLine(1, "Olculuyor...");
  delay(500);
  ldrBase = ldrOku();
  lastLdrVal = ldrBase;
  lcdLine(1, "T" + String(ldrBase) + " E" + String(ldrEsik));
  delay(700);

  // Adim 4: Telegram
  lcdLine(0, "4/4 Telegram");
  if (online) onFirstOnline();
  lcdLine(1, online ? "Hazir" : "Cevrimdisi");
  delay(700);

  wifiWasUp = online;
  wifiDownSince = online ? 0 : millis();
  wifiLastTry = millis();

  Serial.println("Hazir. Alarmlar: " + alarmsToString());
}

// ===================== LOOP =====================

void loop() {
  unsigned long now = millis();
  struct tm t;
  bool timeOk = (time(nullptr) > 1600000000) && getLocalTime(&t, 0);

  // Gun degisince "bugun" sonuclarini sifirla
  if (timeOk && t.tm_yday != todayYday) {
    todayYday = t.tm_yday;
    for (int i = 0; i < MAX_AL; i++) todayRes[i] = 0;
  }

  // WiFi bakimi (bloklamaz)
  if (!wcActive) {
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
        if (!readyAnnounced) onFirstOnline();
        else if (downFor > 30000) sendMsg(OWNER, "📶 WiFi geri bağlandı (" + String(downFor / 60000) + " dk kesinti).");
      }
      if (!ntpConfigured) {
        configTime(UTC_OFFSET_SN, 0, "pool.ntp.org", "time.google.com");
        ntpConfigured = true;
      }
    }
  }
  wifiChangeTick(now);

  // Alarm zamani (1 sn'de bir)
  if (timeOk && now - lastAlarmCheck >= 1000) {
    lastAlarmCheck = now;
    checkAlarms(t);
  }

  // Erteleme bitti
  if (snoozed && st == BEKLE && now > snoozeAt) {
    startAlarm(activeLabel, activeIdx);
  }

  // LDR (100 ms'de bir)
  if (now - lastLdrRead > 100) {
    lastLdrRead = now;
    lastLdrVal = ldrOku();
    if (calActive && now - calPhaseStart >= CAL_SETTLE_MS) {
      calSum += lastLdrVal;
      calCnt++;
    }
  }
  bool acik = abs(lastLdrVal - ldrBase) > ldrEsik;

  // Taban yavasca ortam isigina uyar (sadece kutu kapaliyken, alarm disinda)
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

  // Durum makinesi + LED/buzzer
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

  // Kalibrasyon ve diyalog zaman asimi
  calTick(now);
  if (dialogState != DIALOG_NONE && now - dialogLast > DIALOG_TIMEOUT_MS) {
    dialogState = DIALOG_NONE;
    sendMsg(OWNER, "⌛ İşlem zaman aşımına uğradı, iptal edildi.");
  }

  // LCD
  if (now - lastLcd > 500) {
    lastLcd = now;
    char b[17];
    if (timeOk) sprintf(b, "%02d:%02d:%02d", t.tm_hour, t.tm_min, t.tm_sec);
    else sprintf(b, "--:--:--");
    String l0 = String(b) + (WiFi.status() == WL_CONNECTED ? "  WiFi" : " NoNet");
    String l1 = "";

    if (calActive) {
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
          if (timeOk && (now / 3000) % 2 == 1) l1 = nextAlarmText(t);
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

  // Telegram
  if (WiFi.status() == WL_CONNECTED && !wcActive && now - lastBot > BOT_ARALIK_MS) {
    lastBot = now;
    handleMessages();
  }
}
