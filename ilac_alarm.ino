/*
  Akilli Ilac Alarmi
  ---------------------------------------------------------------------------
  Desteklenen kartlar:
    - Deneyap Kart 1A v2
    - ESP32 DevKit (30/38 pin, WROOM-32)

  Kutuphaneler (Kutuphane Yoneticisi):
    - UniversalTelegramBot (Brian Lough)
    - ArduinoJson (v6 veya v7)
    - LiquidCrystal I2C (Frank de Brabander)

  KART SECIMI: Asagidaki iki satirdan SADECE BIRINI acik birakin.

  BAGLANTILAR
  -----------
  Deneyap Kart 1A v2:
    LDR:     bir ucu 3.3V, diger ucu A0 ve A0'dan 10k direnc ile GND
    Mavi LED: D0   (330 ohm ile)
    Kirmizi LED: D1 (330 ohm ile)
    Buzzer (+): D4, (-): GND  (aktif buzzer)
    LCD I2C: SDA/SCL (kartin I2C pinleri), 3.3V/5V, GND

  ESP32 DevKit:
    LDR:     bir ucu 3.3V, diger ucu GPIO34 ve GPIO34'ten 10k direnc ile GND
    Mavi LED: GPIO25 (330 ohm ile)
    Kirmizi LED: GPIO26 (330 ohm ile)
    Buzzer (+): GPIO27, (-): GND
    LCD I2C: SDA=GPIO21, SCL=GPIO22

  NOT: Kimlik bilgileri secrets.h dosyasinda tutulur.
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

// ===================== KART SECIMI =====================
//#define BOARD_DENEYAP_1A_V2
#define BOARD_ESP32_DEVKIT
// =======================================================

#if defined(BOARD_DENEYAP_1A_V2) && defined(BOARD_ESP32_DEVKIT)
  #error "Ayni anda iki kart secilemez. Birini yorum satirina alin."
#endif

#if defined(BOARD_DENEYAP_1A_V2)
  #define PIN_LDR   A0
  #define PIN_BLUE  D0
  #define PIN_RED   D1
  #define PIN_BUZ   D4
  #define LDR_ESIK  500
#elif defined(BOARD_ESP32_DEVKIT)
  #define PIN_LDR   34      // sadece giris (input-only) ADC1
  #define PIN_BLUE  25
  #define PIN_RED   26
  #define PIN_BUZ   27
  #define LDR_ESIK  800
#else
  #error "Kart secilmedi! BOARD_DENEYAP_1A_V2 veya BOARD_ESP32_DEVKIT tanimlayin."
#endif

// I2C LCD adresi: cogu modul 0x27, bazi moduller 0x3F
#define LCD_ADDR 0x27

// Telegram TLS sertifika dogrulamasi (1 yapmak icin kutuphanenin
// TelegramCertificate.h dosyasindaki sertifikanin gecerli oldugundan emin olun)
#define USE_TELEGRAM_CERT 0

// ---- AYARLAR ----
const unsigned long ACIK_SURE_MS  = 1500;              // kapak bu kadar acik kalirsa "alindi"
const unsigned long KACIRMA_MS    = 15UL * 60000;      // 15 dk
const unsigned long ERTELE_MS     = 10UL * 60000;      // 10 dk
const unsigned long BOT_ARALIK_MS = 2000;
const unsigned long ALARM_GRACE_S = 120;               // dakika kacirsa telafi penceresi
const long  UTC_OFFSET_SN         = 3 * 3600;          // Turkiye UTC+3
const int   MAX_AL                = 8;
const int   MAX_HIST              = 20;

// ---- NESNELER ----
WiFiClientSecure secured;
UniversalTelegramBot bot(BOT_TOKEN, secured);
LiquidCrystal_I2C lcd(LCD_ADDR, 16, 2);
Preferences prefs;

// ---- ALARM MODELI ----
struct Alarm {
  uint8_t h;
  uint8_t m;
  uint8_t days;        // bit0=Pazar, bit1=Pzt ... bit6=Cmt
  char label[16];
};

Alarm alarms[MAX_AL];
int alN = 0;
uint32_t lastFired[MAX_AL] = {0};

enum State { BEKLE, ALARM, ALINDI, KACIRILDI };
State st = BEKLE;

int ldrBase = 0;
int lastLdrVal = 0;
unsigned long openSince = 0;
unsigned long stStart = 0;
unsigned long lastBot = 0, lastLcd = 0, lastLdrRead = 0, lastAlarmCheck = 0;
unsigned long lastWifiTry = 0, lastNtp = 0;
bool snoozed = false;
unsigned long snoozeAt = 0;
bool wasOpen = false;
bool ntpConfigured = false;
bool readyAnnounced = false;

String lastTaken = "-";
String activeLabel = "Doz";

// Gecmis (NVS'te saklanir)
String hist[MAX_HIST];
int histCount = 0;

const char* KBD_ALARM =
  "[[{\"text\":\"\xE2\x9C\x85 Aldim\",\"callback_data\":\"aldim\"},"
  "{\"text\":\"\xE2\x8F\xB0 10 dk\",\"callback_data\":\"ertele\"}]]";

// ===================== YARDIMCILAR =====================

String twoDigit(int v) {
  char b[4];
  sprintf(b, "%02d", v);
  return String(b);
}

String hhmm(const Alarm &a) {
  return twoDigit(a.h) + ":" + twoDigit(a.m);
}

bool allDigits(const String &s) {
  if (s.length() == 0) return false;
  for (unsigned int i = 0; i < s.length(); i++) {
    char c = s.charAt(i);
    if (c < '0' || c > '9') return false;
  }
  return true;
}

bool parseTime(const String &tok, uint8_t &h, uint8_t &m) {
  int c = tok.indexOf(':');
  if (c <= 0 || c >= (int)tok.length() - 1) return false;
  String hs = tok.substring(0, c);
  String ms = tok.substring(c + 1);
  hs.trim(); ms.trim();
  if (!allDigits(hs) || !allDigits(ms)) return false;
  long hh = hs.toInt();
  long mm = ms.toInt();
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return false;
  h = (uint8_t)hh;
  m = (uint8_t)mm;
  return true;
}

int dayBit(const String &n) {
  if (n == "paz") return 0;
  if (n == "pzt") return 1;
  if (n == "sal") return 2;
  if (n == "car") return 3;
  if (n == "per") return 4;
  if (n == "cum") return 5;
  if (n == "cmt") return 6;
  return -1;
}

bool parseDays(String s, uint8_t &mask) {
  s.trim();
  s.toLowerCase();
  if (s == "hepsi" || s == "hergun" || s == "her gun") {
    mask = 0x7F; return true;
  }
  if (s == "haftaici" || s == "hafta-ici") {
    mask = 0x3E; return true;
  }
  if (s == "haftasonu" || s == "hafta-sonu") {
    mask = 0x41; return true;
  }

  uint8_t m = 0;
  bool ok = false;
  int pos = 0;
  while (pos <= (int)s.length()) {
    int c = s.indexOf(',', pos);
    String tok = (c < 0) ? s.substring(pos) : s.substring(pos, c);
    tok.trim();
    if (tok.length() > 0) {
      int b = dayBit(tok);
      if (b < 0) return false;
      m |= (1 << b);
      ok = true;
    }
    if (c < 0) break;
    pos = c + 1;
  }
  if (!ok) return false;
  mask = m;
  return true;
}

void addAlarmRaw(uint8_t h, uint8_t m, const String &label, uint8_t days) {
  if (alN >= MAX_AL) return;
  alarms[alN].h = h;
  alarms[alN].m = m;
  alarms[alN].days = (days == 0) ? 0x7F : days;

  String l = label;
  l.trim();
  if (l.length() == 0) l = "Doz";
  l.replace("|", "/");
  l.replace(";", ",");
  if (l.length() > 15) l = l.substring(0, 15);
  strncpy(alarms[alN].label, l.c_str(), sizeof(alarms[alN].label) - 1);
  alarms[alN].label[sizeof(alarms[alN].label) - 1] = 0;
  alN++;
}

String daysToString(uint8_t d) {
  if (d == 0x7F) return "her gun";
  if (d == 0x3E) return "hafta ici";
  if (d == 0x41) return "hafta sonu";
  static const char* names[7] = {"Paz", "Pzt", "Sal", "Car", "Per", "Cum", "Cmt"};
  String s;
  for (int i = 0; i < 7; i++) {
    if (d & (1 << i)) {
      if (s.length()) s += " ";
      s += names[i];
    }
  }
  return s.length() ? s : "gun yok";
}

String fireKey(int i) {
  return "f" + String(i);
}

void saveAlarms() {
  String s;
  for (int i = 0; i < alN; i++) {
    s += hhmm(alarms[i]);
    s += "|";
    s += alarms[i].label;
    s += "|";
    s += String(alarms[i].days);
    if (i < alN - 1) s += ";";
  }
  prefs.putString("alarms", s);
}

void resetFired() {
  for (int i = 0; i < MAX_AL; i++) {
    lastFired[i] = 0;
    prefs.remove(fireKey(i).c_str());
  }
}

void loadFired() {
  for (int i = 0; i < MAX_AL; i++) {
    lastFired[i] = prefs.getUInt(fireKey(i).c_str(), 0);
  }
}

bool rebuildFromTimes(const String &arg) {
  uint8_t hs[MAX_AL], ms[MAX_AL];
  int n = 0, pos = 0;
  while (pos < (int)arg.length() && n < MAX_AL) {
    int sp = arg.indexOf(' ', pos);
    String tok = (sp < 0) ? arg.substring(pos) : arg.substring(pos, sp);
    tok.trim();
    uint8_t h, m;
    if (tok.length() > 0 && parseTime(tok, h, m)) {
      hs[n] = h; ms[n] = m; n++;
    }
    if (sp < 0) break;
    pos = sp + 1;
  }
  if (n == 0) return false;

  alN = 0;
  for (int i = 0; i < n; i++) {
    addAlarmRaw(hs[i], ms[i], "Doz" + String(i + 1), 0x7F);
  }
  resetFired();
  saveAlarms();
  return true;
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

      int p1 = item.indexOf('|');
      if (p1 < 0) continue;
      int p2 = item.indexOf('|', p1 + 1);

      String tstr = item.substring(0, p1);
      String lbl = (p2 < 0) ? item.substring(p1 + 1) : item.substring(p1 + 1, p2);
      int d = 127;
      if (p2 >= 0) {
        d = item.substring(p2 + 1).toInt();
        if (d <= 0 || d > 127) d = 127;
      }

      uint8_t h, m;
      if (parseTime(tstr, h, m)) addAlarmRaw(h, m, lbl, (uint8_t)d);
    }
  }

  if (alN == 0) {
    // Eski "saat" anahtarindan gecis veya varsayilan
    String legacy = prefs.getString("saat", "09:00 21:00");
    if (!rebuildFromTimes(legacy)) {
      rebuildFromTimes("09:00 21:00");
    }
  }
}

String alarmsToString() {
  String s;
  for (int i = 0; i < alN; i++) {
    if (i) s += " ";
    s += hhmm(alarms[i]);
  }
  return s;
}

String listAlarms() {
  if (alN == 0) return "Kayitli alarm yok.";
  String s = "Alarmlar:\n";
  for (int i = 0; i < alN; i++) {
    s += String(i + 1) + ") " + hhmm(alarms[i]) + "  [" + alarms[i].label + "]  " + daysToString(alarms[i].days);
    if (i < alN - 1) s += "\n";
  }
  return s;
}

// ===================== GECMIS =====================

void saveHistory() {
  String s;
  for (int i = 0; i < histCount; i++) {
    if (i) s += "\n";
    s += hist[i];
  }
  prefs.putString("gecmis", s);
}

void loadHistory() {
  histCount = 0;
  String s = prefs.getString("gecmis", "");
  int pos = 0;
  while (pos < (int)s.length() && histCount < MAX_HIST) {
    int e = s.indexOf('\n', pos);
    String item = (e < 0) ? s.substring(pos) : s.substring(pos, e);
    item.trim();
    if (item.length() > 0) hist[histCount++] = item;
    if (e < 0) break;
    pos = e + 1;
  }
}

void addHistory(const String &entry) {
  String e = entry;
  e.replace("\n", " ");
  if (histCount >= MAX_HIST) {
    for (int i = 1; i < MAX_HIST; i++) hist[i - 1] = hist[i];
    histCount = MAX_HIST - 1;
  }
  hist[histCount++] = e;
  saveHistory();
}

String nowStamp() {
  struct tm t;
  if (!getLocalTime(&t, 0)) return "--.-- --:--";
  char b[20];
  strftime(b, sizeof(b), "%d.%m %H:%M", &t);
  return String(b);
}

String historyText(int limit) {
  if (histCount == 0) return "Gecmis yok.";
  int start = histCount - limit;
  if (start < 0) start = 0;
  String s = "Son kayitlar:\n";
  for (int i = start; i < histCount; i++) {
    s += "- " + hist[i];
    if (i < histCount - 1) s += "\n";
  }
  return s;
}

// ===================== LCD / SENSOR =====================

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

// ===================== TELEGRAM GONDERIM =====================

bool sendMsg(const String &chat, const String &text) {
  if (WiFi.status() != WL_CONNECTED) return false;
  return bot.sendMessage(chat, text, "");
}

void notifyAll(const String &msg) {
  sendMsg(CHAT_ID, msg);
  if (String(YAKIN_CHAT_ID).length() > 0) sendMsg(YAKIN_CHAT_ID, msg);
}

void notifyAlarm(const String &msg) {
  if (WiFi.status() == WL_CONNECTED) {
    bot.sendMessageWithInlineKeyboard(CHAT_ID, msg, "", KBD_ALARM);
    if (String(YAKIN_CHAT_ID).length() > 0) sendMsg(YAKIN_CHAT_ID, msg);
  }
}

// ===================== DURUM MAKINESI =====================

void startAlarm(const String &label) {
  st = ALARM;
  stStart = millis();
  snoozed = false;
  openSince = 0;
  activeLabel = (label.length() > 0) ? label : "Doz";

  String msg = "\xF0\x9F\x92\x8A Ilac zamani! (" + activeLabel + ")\n";
  msg += "Kutuyu ac ya da /aldim yaz.";
  notifyAlarm(msg);
}

void markTaken() {
  String stamp = nowStamp();
  lastTaken = stamp;
  prefs.putString("son", lastTaken);

  st = ALINDI;
  stStart = millis();
  snoozed = false;
  addHistory(stamp + " ALINDI " + activeLabel);
  notifyAll("\xE2\x9C\x85 Ilac alindi: " + lastTaken);
}

void snoozeAlarm() {
  st = BEKLE;
  snoozed = true;
  snoozeAt = millis() + ERTELE_MS;
  openSince = 0;
  sendMsg(CHAT_ID, "\xE2\x8F\xB0 10 dk ertelendi. (" + activeLabel + ")");
}

void markMissed() {
  st = KACIRILDI;
  stStart = millis();
  addHistory(nowStamp() + " KACIRILDI " + activeLabel);
  notifyAll("\xE2\x9A\xA0\xEF\xB8\x8F Doz KACIRILDI! 15 dk icinde ilac alinmadi. (" + activeLabel + ")");
}

// ===================== ALARM ZAMANI =====================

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
  if (nowT <= 0) return;

  int firstIdx = -1;
  for (int i = 0; i < alN; i++) {
    if (!(alarms[i].days & (1 << t.tm_wday))) continue;

    time_t tgt = alarmTargetEpoch(alarms[i], t);
    if (tgt <= 0) continue;

    long diff = (long)(nowT - tgt);
    if (diff < 0 || diff > (long)ALARM_GRACE_S) continue;
    if (lastFired[i] == (uint32_t)tgt) continue;

    if (firstIdx < 0) firstIdx = i;
  }

  if (firstIdx >= 0 && st != ALARM) {
    time_t tgt = alarmTargetEpoch(alarms[firstIdx], t);
    lastFired[firstIdx] = (uint32_t)tgt;
    prefs.putUInt(fireKey(firstIdx).c_str(), lastFired[firstIdx]);
    startAlarm(String(alarms[firstIdx].label));
  }
}

// ===================== TELEGRAM KOMUTLARI =====================

String helpText() {
  return String(
    "Komutlar:\n"
    "/aldim - Ilaci aldim olarak isaretle\n"
    "/ertele - 10 dk ertele (alarm calarken)\n"
    "/durum - Durum ozeti\n"
    "/saat 09:00 21:00 - Tum alarmlari yeniden ayarla\n"
    "/ekle 09:00 Sabah - Etiketli alarm ekle\n"
    "/sil 2 - 2 numarali alarmi sil\n"
    "/gun 2 haftasonu - Alarmin gunlerini ayarla (hepsi/haftaici/haftasonu/Pzt,Sal)\n"
    "/liste - Alarmlari listele\n"
    "/bugun - Bugunku alarmlar\n"
    "/gecmis - Son kayitlar\n"
    "/help - Bu mesaj");
}

void cmdDurum() {
  String m = "Son alim: " + lastTaken + "\n";
  m += "Alarmlar: " + alarmsToString() + "\n";
  m += "Aktif: " + activeLabel + "\n";
  switch (st) {
    case ALARM:     m += "Durum: ALARM CALIYOR"; break;
    case ALINDI:    m += "Durum: alindi"; break;
    case KACIRILDI: m += "Durum: kacirildi"; break;
    default:        m += "Durum: bekleniyor"; break;
  }
  m += String("\nWiFi: ") + (WiFi.status() == WL_CONNECTED ? "bagli" : "yok");
  if (snoozed) m += "\nErteleme aktif";
  sendMsg(CHAT_ID, m);
}

void cmdBugun() {
  struct tm t;
  if (!getLocalTime(&t, 500)) {
    sendMsg(CHAT_ID, "Saat henuz senkron degil, tekrar deneyin.");
    return;
  }
  time_t nowT = time(nullptr);
  bool any = false;
  String m = "Bugun:\n";
  for (int i = 0; i < alN; i++) {
    if (!(alarms[i].days & (1 << t.tm_wday))) continue;
    any = true;
    time_t tgt = alarmTargetEpoch(alarms[i], t);
    String durum;
    if (lastFired[i] == (uint32_t)tgt) durum = "tetiklendi";
    else if (nowT >= tgt) durum = "gecildi";
    else durum = "bekliyor";
    m += hhmm(alarms[i]) + " [" + alarms[i].label + "] " + durum + "\n";
  }
  if (!any) m += "Bugun alarm yok.";
  sendMsg(CHAT_ID, m);
}

void handleCallback(const String &data, const String &qid) {
  if (data == "aldim") {
    if (st == ALARM || st == KACIRILDI) {
      markTaken();
      bot.answerCallbackQuery(qid, "Kaydedildi");
    } else {
      bot.answerCallbackQuery(qid, "Su an aktif alarm yok");
    }
  } else if (data == "ertele") {
    if (st == ALARM) {
      snoozeAlarm();
      bot.answerCallbackQuery(qid, "10 dk ertelendi");
    } else {
      bot.answerCallbackQuery(qid, "Su an aktif alarm yok");
    }
  } else {
    bot.answerCallbackQuery(qid, "Bilinmeyen komut");
  }
}

void handleMessages() {
  int n = bot.getUpdates(bot.last_message_received + 1);
  while (n) {
    for (int i = 0; i < n; i++) {
      String cid = bot.messages[i].chat_id;
      if (cid != String(CHAT_ID)) continue;   // sadece sahibi

      if (bot.messages[i].type == "callback_query") {
        handleCallback(bot.messages[i].text, bot.messages[i].query_id);
        continue;
      }

      String text = bot.messages[i].text;
      text.trim();
      if (text.length() == 0) continue;

      if (text == "/start" || text == "/help") {
        sendMsg(cid, helpText());
      } else if (text == "/aldim") {
        if (st == ALARM || st == KACIRILDI) markTaken();
        else sendMsg(cid, "Su an aktif alarm yok.");
      } else if (text == "/ertele") {
        if (st == ALARM) snoozeAlarm();
        else sendMsg(cid, "Su an aktif alarm yok.");
      } else if (text == "/durum") {
        cmdDurum();
      } else if (text == "/liste") {
        sendMsg(cid, listAlarms());
      } else if (text == "/bugun") {
        cmdBugun();
      } else if (text == "/gecmis") {
        sendMsg(cid, historyText(10));
      } else if (text.startsWith("/saat")) {
        String arg = text.substring(5);
        arg.trim();
        if (rebuildFromTimes(arg)) {
          sendMsg(cid, "Kaydedildi: " + alarmsToString());
        } else {
          sendMsg(cid, "Hatali. Ornek: /saat 09:00 21:00");
        }
      } else if (text.startsWith("/ekle")) {
        String arg = text.substring(5);
        arg.trim();
        int sp = arg.indexOf(' ');
        String tstr = (sp < 0) ? arg : arg.substring(0, sp);
        String lbl = (sp < 0) ? "Doz" : arg.substring(sp + 1);
        uint8_t h, m;
        if (!parseTime(tstr, h, m)) {
          sendMsg(cid, "Hatali. Ornek: /ekle 09:00 Sabah");
        } else if (alN >= MAX_AL) {
          sendMsg(cid, "Maksimum " + String(MAX_AL) + " alarm eklenebilir.");
        } else {
          addAlarmRaw(h, m, lbl, 0x7F);
          resetFired();
          saveAlarms();
          sendMsg(cid, "Eklendi: " + hhmm(alarms[alN - 1]) + " [" + alarms[alN - 1].label + "]");
        }
      } else if (text.startsWith("/gun")) {
        String arg = text.substring(4);
        arg.trim();
        int sp = arg.indexOf(' ');
        if (sp < 0) {
          sendMsg(cid, "Hatali. Ornek: /gun 2 haftasonu");
        } else {
          int idx = arg.substring(0, sp).toInt();
          String dstr = arg.substring(sp + 1);
          uint8_t mask;
          if (idx < 1 || idx > alN) {
            sendMsg(cid, "Gecersiz numara. /liste ile bakin.");
          } else if (!parseDays(dstr, mask)) {
            sendMsg(cid, "Hatali gun. ornek: haftaici / haftasonu / Pzt,Car,Cum");
          } else {
            alarms[idx - 1].days = mask;
            resetFired();
            saveAlarms();
            sendMsg(cid, hhmm(alarms[idx - 1]) + " -> " + daysToString(mask));
          }
        }
      } else if (text.startsWith("/sil")) {
        int idx = text.substring(4).toInt();
        if (idx < 1 || idx > alN) {
          sendMsg(cid, "Gecersiz numara. /liste ile bakin.");
        } else {
          int k = idx - 1;
          String removed = hhmm(alarms[k]);
          for (int j = k; j < alN - 1; j++) {
            alarms[j] = alarms[j + 1];
            lastFired[j] = lastFired[j + 1];
          }
          alN--;
          resetFired();
          saveAlarms();
          sendMsg(cid, "Silindi: " + removed + ". Kalan: " + alarmsToString());
        }
      } else {
        sendMsg(cid, "Bilinmeyen komut. /help yazin.");
      }
    }
    n = bot.getUpdates(bot.last_message_received + 1);
  }
}

// ===================== WIFI / NTP =====================

void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) {
    if (!ntpConfigured) {
      configTime(UTC_OFFSET_SN, 0, "pool.ntp.org", "time.google.com");
      ntpConfigured = true;
      lastNtp = millis();
    } else if (millis() - lastNtp > 6UL * 3600UL * 1000UL) {
      configTime(UTC_OFFSET_SN, 0, "pool.ntp.org", "time.google.com");
      lastNtp = millis();
    }

    if (!readyAnnounced) {
      readyAnnounced = true;
      sendMsg(CHAT_ID, "\xF0\x9F\xA4\x96 Ilac alarmi hazir. Alarmlar: " + alarmsToString());
    }
    return;
  }

  ntpConfigured = false;
  if (millis() - lastWifiTry < 10000) return;
  lastWifiTry = millis();
  Serial.println("WiFi yeniden baglaniyor...");
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASS);
}

// ===================== SETUP =====================

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BLUE, OUTPUT);
  pinMode(PIN_RED, OUTPUT);
  pinMode(PIN_BUZ, OUTPUT);
  digitalWrite(PIN_BLUE, LOW);
  digitalWrite(PIN_RED, LOW);
  digitalWrite(PIN_BUZ, LOW);

  analogReadResolution(12);

  lcd.init();
  lcd.backlight();
  lcdLine(0, "Ilac Alarmi");
  lcdLine(1, "Baslatiliyor...");

  prefs.begin("ilac", false);
  loadAlarms();
  loadHistory();
  loadFired();
  lastTaken = prefs.getString("son", "-");

  // WiFi
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  lcdLine(1, "WiFi baglaniyor");
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 20000) {
    digitalWrite(PIN_BLUE, !digitalRead(PIN_BLUE));
    delay(300);
  }
  digitalWrite(PIN_BLUE, LOW);

  // TLS (WiFi durumundan bagimsiz yapilandirilmali)
#if USE_TELEGRAM_CERT
  secured.setCACert(TELEGRAM_CERTIFICATE_ROOT);
#else
  secured.setInsecure();
#endif

  if (WiFi.status() == WL_CONNECTED) {
    configTime(UTC_OFFSET_SN, 0, "pool.ntp.org", "time.google.com");
    ntpConfigured = true;
    lastNtp = millis();
  }

  // LDR kalibrasyonu (kutu KAPALIYKEN acilmali)
  lcdLine(1, "LDR kalibrasyon");
  delay(500);
  ldrBase = ldrOku();
  lastLdrVal = ldrBase;

  if (WiFi.status() == WL_CONNECTED) {
    readyAnnounced = true;
    sendMsg(CHAT_ID, "\xF0\x9F\xA4\x96 Ilac alarmi hazir. Alarmlar: " + alarmsToString());
  }

  Serial.println("Hazir. Alarmlar: " + alarmsToString());
}

// ===================== LOOP =====================

void loop() {
  struct tm t;
  bool timeOk = getLocalTime(&t, 50);
  unsigned long now = millis();

  ensureWifi();

  // Alarm zamani (1 sn'de bir kontrol)
  if (timeOk && now - lastAlarmCheck >= 1000) {
    lastAlarmCheck = now;
    checkAlarms(t);
  }

  // Erteleme
  if (snoozed && st == BEKLE && now > snoozeAt) {
    startAlarm(activeLabel);
  }

  // LDR (100 ms'de bir oku)
  if (now - lastLdrRead > 100) {
    lastLdrRead = now;
    lastLdrVal = ldrOku();
  }
  bool acik = abs(lastLdrVal - ldrBase) > LDR_ESIK;

  if (st == ALARM) {
    // Sadece alarm sirasinda kapali->acik gecisi "alindi" sayilir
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
      digitalWrite(PIN_BLUE, WiFi.status() == WL_CONNECTED);
      digitalWrite(PIN_RED, LOW);
      digitalWrite(PIN_BUZ, LOW);
      break;

    case ALARM:
      digitalWrite(PIN_BLUE, LOW);
      digitalWrite(PIN_RED, (now / 400) % 2);
      digitalWrite(PIN_BUZ, (now % 1000) < 150);
      if (acikYeterli) {
        markTaken();
      } else if (now - stStart > KACIRMA_MS) {
        markMissed();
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

  // LCD
  if (now - lastLcd > 500) {
    lastLcd = now;
    char b[17];
    if (timeOk) sprintf(b, "%02d:%02d:%02d", t.tm_hour, t.tm_min, t.tm_sec);
    else sprintf(b, "--:--:--");
    lcdLine(0, String(b) + (WiFi.status() == WL_CONNECTED ? "  WiFi" : " NoNet"));
    switch (st) {
      case BEKLE:     lcdLine(1, "Son:" + lastTaken); break;
      case ALARM:     lcdLine(1, "ILAC ZAMANI!"); break;
      case ALINDI:    lcdLine(1, "ALINDI OK"); break;
      case KACIRILDI: lcdLine(1, "DOZ KACIRILDI"); break;
    }
  }

  // Telegram
  if (WiFi.status() == WL_CONNECTED && now - lastBot > BOT_ARALIK_MS) {
    lastBot = now;
    handleMessages();
  }
}
