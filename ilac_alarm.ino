/*
  Akilli Ilac Alarmi - Deneyap Kart 1A v2
  LDR + mavi/kirmizi LED + aktif buzzer + I2C LCD 16x2 + Telegram

  Kutuphaneler (Kutuphane Yoneticisi):
   - UniversalTelegramBot (Brian Lough)
   - ArduinoJson (v6 veya v7)
   - LiquidCrystal I2C (Frank de Brabander)
  Kart: Deneyap Kart 1A v2 (Deneyap kart paketi kurulu olmali)

  BAGLANTI:
   LDR: bir ucu 3.3V, diger ucu A0 ve A0'dan 10k direnc ile GND
   Mavi LED   -> D0 (330 ohm direnc ile)
   Kirmizi LED-> D1 (330 ohm direnc ile)
   Buzzer (+) -> D4, (-) -> GND
   LCD I2C    -> SDA/SCL (kartin I2C pinleri), 5V veya 3.3V, GND
*/

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h>
#include <ArduinoJson.h>
#include <LiquidCrystal_I2C.h>
#include <Preferences.h>
#include <time.h>
// ======== KENDI BILGILERINI YAZ (GitHub'a gercek bilgilerle PUSHLAMA!) ========
#define WIFI_SSID      "wifi_adi"
#define WIFI_PASS      "wifi_sifresi"
#define BOT_TOKEN      "123456:ABC-DEF..."   // @BotFather'dan
#define CHAT_ID        "123456789"           // @userinfobot'tan
#define YAKIN_CHAT_ID  ""                    // istege bagli: yakinin chat id'si
// ==============================================================================

// ---- PINLER (derleme hatasi alirsan GPIO numarasi yaz) ----
#define PIN_LDR   A0
#define PIN_BLUE  D0
#define PIN_RED   D1
#define PIN_BUZ   D4

// ---- AYARLAR ----
const int  LDR_ESIK        = 500;                 // kutu acildi sayilma farki
const unsigned long ACIK_SURE_MS   = 1500;        // kapak bu kadar acik kalirsa "alindi"
const unsigned long KACIRMA_MS     = 15UL * 60000; // 15 dk
const unsigned long ERTELE_MS      = 10UL * 60000; // 10 dk
const unsigned long BOT_ARALIK_MS  = 2000;
const long  UTC_OFFSET_SN  = 3 * 3600;            // Turkiye UTC+3

WiFiClientSecure secured;
UniversalTelegramBot bot(BOT_TOKEN, secured);
LiquidCrystal_I2C lcd(0x27, 16, 2);               // adres 0x3F olabilir
Preferences prefs;

enum State { BEKLE, ALARM, ALINDI, KACIRILDI };
State st = BEKLE;

const int MAX_AL = 4;
int alH[MAX_AL], alM[MAX_AL], alN = 0;
int firedDay[MAX_AL] = {-1, -1, -1, -1};

int ldrBase = 0;
unsigned long openSince = 0;
unsigned long stStart = 0;
unsigned long lastBot = 0, lastLcd = 0;
bool snoozed = false;
unsigned long snoozeAt = 0;
String lastTaken = "-";

// ---------- yardimcilar ----------
bool parseAlarms(String s) {
  alN = 0;
  int pos = 0;
  while (pos < (int)s.length() && alN < MAX_AL) {
    int sp = s.indexOf(' ', pos);
    String tok = (sp < 0) ? s.substring(pos) : s.substring(pos, sp);
    tok.trim();
    int h, m;
    if (tok.length() > 0 && sscanf(tok.c_str(), "%d:%d", &h, &m) == 2 &&
        h >= 0 && h < 24 && m >= 0 && m < 60) {
      alH[alN] = h; alM[alN] = m; alN++;
    }
    if (sp < 0) break;
    pos = sp + 1;
  }
  return alN > 0;
}

String alarmsToString() {
  String s = "";
  for (int i = 0; i < alN; i++) {
    char b[8];
    sprintf(b, "%02d:%02d", alH[i], alM[i]);
    s += b;
    if (i < alN - 1) s += " ";
  }
  return s;
}

void lcdLine(int row, String s) {
  while (s.length() < 16) s += ' ';
  lcd.setCursor(0, row);
  lcd.print(s.substring(0, 16));
}

int ldrOku() {
  long t = 0;
  for (int i = 0; i < 10; i++) { t += analogRead(PIN_LDR); delay(2); }
  return t / 10;
}

void notifyAll(String msg) {
  bot.sendMessage(CHAT_ID, msg, "");
  if (String(YAKIN_CHAT_ID).length() > 0) bot.sendMessage(YAKIN_CHAT_ID, msg, "");
}

void startAlarm() {
  st = ALARM;
  stStart = millis();
  snoozed = false;
  bot.sendMessage(CHAT_ID, "💊 Ilac zamani! Kutuyu ac ya da /aldim yaz.", "");
}

void markTaken() {
  struct tm t;
  if (getLocalTime(&t)) {
    char b[20];
    strftime(b, sizeof(b), "%d.%m %H:%M", &t);
    lastTaken = String(b);
  }
  st = ALINDI;
  stStart = millis();
  snoozed = false;
  bot.sendMessage(CHAT_ID, "✅ Ilac alindi: " + lastTaken, "");
}

// ---------- Telegram ----------
void handleMessages() {
  int n = bot.getUpdates(bot.last_message_received + 1);
  while (n) {
    for (int i = 0; i < n; i++) {
      String cid  = bot.messages[i].chat_id;
      String text = bot.messages[i].text;
      if (cid != String(CHAT_ID)) continue;   // sadece sen

      if (text == "/start") {
        bot.sendMessage(cid, "Komutlar:\n/aldim\n/durum\n/ertele\n/saat 09:00 21:00", "");
      } else if (text == "/aldim") {
        markTaken();
      } else if (text == "/ertele") {
        if (st == ALARM) {
          st = BEKLE;
          snoozed = true;
          snoozeAt = millis() + ERTELE_MS;
          bot.sendMessage(cid, "⏰ 10 dk ertelendi.", "");
        } else {
          bot.sendMessage(cid, "Su an aktif alarm yok.", "");
        }
      } else if (text == "/durum") {
        String m = "Son alim: " + lastTaken + "\nAlarmlar: " + alarmsToString();
        m += (st == ALARM) ? "\nDurum: ALARM CALIYOR" : "\nDurum: bekleniyor";
        bot.sendMessage(cid, m, "");
      } else if (text.startsWith("/saat")) {
        String arg = text.substring(5);
        arg.trim();
        if (parseAlarms(arg)) {
          prefs.putString("saat", alarmsToString());
          bot.sendMessage(cid, "Kaydedildi: " + alarmsToString(), "");
        } else {
          parseAlarms(prefs.getString("saat", "09:00 21:00"));
          bot.sendMessage(cid, "Hatali. Ornek: /saat 09:00 21:00", "");
        }
      }
    }
    n = bot.getUpdates(bot.last_message_received + 1);
  }
}

// ---------- setup ----------
void setup() {
  Serial.begin(115200);
  pinMode(PIN_BLUE, OUTPUT);
  pinMode(PIN_RED, OUTPUT);
  pinMode(PIN_BUZ, OUTPUT);

  lcd.init();
  lcd.backlight();
  lcdLine(0, "Ilac Alarmi");
  lcdLine(1, "WiFi baglaniyor");

  prefs.begin("ilac", false);
  parseAlarms(prefs.getString("saat", "09:00 21:00"));

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 20000) {
    digitalWrite(PIN_BLUE, !digitalRead(PIN_BLUE));
    delay(300);
  }
  secured.setInsecure();
  configTime(UTC_OFFSET_SN, 0, "pool.ntp.org", "time.google.com");

  lcdLine(1, "LDR kalibrasyon");
  delay(500);
  ldrBase = ldrOku();                      // kutu KAPALIYKEN acilmali

  if (WiFi.status() == WL_CONNECTED)
    bot.sendMessage(CHAT_ID, "🤖 Ilac alarmi hazir. Alarmlar: " + alarmsToString(), "");
}

// ---------- loop ----------
void loop() {
  struct tm t;
  bool timeOk = getLocalTime(&t, 50);
  unsigned long now = millis();

  // alarm zamani kontrolu
  if (timeOk && st != ALARM) {
    for (int i = 0; i < alN; i++) {
      if (t.tm_hour == alH[i] && t.tm_min == alM[i] && firedDay[i] != t.tm_yday) {
        firedDay[i] = t.tm_yday;
        startAlarm();
      }
    }
  }
  if (snoozed && st == BEKLE && now > snoozeAt) startAlarm();

  // kutu acildi mi (LDR)
  bool acik = abs(ldrOku() - ldrBase) > LDR_ESIK;
  if (acik) { if (openSince == 0) openSince = now; }
  else openSince = 0;
  bool acikYeterli = openSince != 0 && (now - openSince > ACIK_SURE_MS);

  // durum makinesi + LED/buzzer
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
      if (acikYeterli) markTaken();
      else if (now - stStart > KACIRMA_MS) {
        st = KACIRILDI;
        stStart = now;
        notifyAll("⚠️ Doz KACIRILDI! 15 dk icinde ilac alinmadi.");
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
