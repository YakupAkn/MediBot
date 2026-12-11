// bu dosyanın adını secrets.h yap ve ilac_alarm.ino ile AYNI klasöre koy dostum
// içine kendi bilgilerini yaz. kimseyle paylaşma, github'a da atma!

#define WIFI_SSID  "ev_wifi_adin"
#define WIFI_PASS  "ev_wifi_sifren"

// bilgisayarda server.py çalışınca ekranda yazan adres. başı http:// ile başlıyor, sonunda / YOK
// (bilgisayar ve cihaz AYNI wi-fi'a bağlı olmalı, windows güvenlik duvarına da izin ver)
#define SERVER_URL "http://192.168.1.20:8000"

// sunucudaki config.json içindeki reg_key ile BİREBİR aynı olacak, bir harf farklıysa kayıt olamazsın
#define REG_KEY    "uzun-rastgele-bir-anahtar-yaz"
