#!/usr/bin/env python3
"""MediBot — seri porttan kurulum (BLE provisioning) modunu baslatir.

Kullanim:
    python medibot/kurulum.py            # COM3, 115200
    python medibot/kurulum.py --port COM5
    python medibot/kurulum.py --duration 40   # sadece dinle, komut gonderme

Kart kurulum moduna girince ekranda/seride cikan cihaz adi (PROV_MB-...)
ve PoP kodu bu betik tarafindan yazdirilir. Android uygulamasinda bu ikisi
kullanilarak Wi-Fi + sunucu adresi + REG_KEY gonderilir.
"""

import argparse
import re
import sys
import time

try:
    import serial
except ImportError:
    sys.exit("pyserial kurulu degil: pip install pyserial")


def main() -> int:
    ap = argparse.ArgumentParser(description="MediBot kurulum modu baslatici")
    ap.add_argument("--port", default="COM3", help="seri port (varsayilan COM3)")
    ap.add_argument("--baud", type=int, default=115200, help="baud hizi (115200)")
    ap.add_argument("--timeout", type=float, default=45.0, help="kurulum banner'i icin bekleme (sn)")
    ap.add_argument("--duration", type=float, default=None,
                    help="sadece bu kadar sn dinle, 'kurulum' komutu gonderme")
    ap.add_argument("--cmd", default="kurulum", help="gonderilecek komut")
    args = ap.parse_args()

    try:
        # ONEMLI: pyserial portu acarken DTR/RTS'i varsayilan olarak true yapar.
        # Bu kartta DTR/RTS otomatik-reset devresine bagli; acma/kapama ESP32'yi
        # resetler ve kart kurulum modundan cikip Wi-Fi'ye geri baglanir.
        # Bu yuzden ikisini de acmadan once/kapatmadan once false yapiyoruz.
        ser = serial.Serial()
        ser.port = args.port
        ser.baudrate = args.baud
        ser.timeout = 0.25
        ser.dtr = False
        ser.rts = False
        ser.open()
    except Exception as e:
        print(f"[HATA] {args.port} acilamadi: {e}")
        return 1

    try:
        # boot logu / eski tampon temizligi
        time.sleep(0.4)
        ser.reset_input_buffer()

        if args.duration is None:
            print(f"[*] {args.port} uzerinden '{args.cmd}' gonderiliyor...")
            # Kart sunucu poll'u sirasinda birkac sn mesgul olabilir; birkac kez dene.
            sent_at = time.time()
            deadline = sent_at + args.timeout
            device = None
            pop = None
            last_send = 0.0
            started = False
        else:
            print(f"[*] {args.port} dinleniyor ({args.duration:.0f} sn)...")
            deadline = time.time() + args.duration
            device = None
            pop = None
            last_send = None
            started = True

        buf = ""
        while time.time() < deadline:
            if args.duration is None and time.time() - last_send > 5.0:
                ser.write((args.cmd + "\n").encode())
                ser.flush()
                last_send = time.time()

            data = ser.read(4096)
            if data:
                text = data.decode("utf-8", "replace")
                buf += text
                sys.stdout.write(text)
                sys.stdout.flush()

                m = re.search(r"Cihaz Adi\s*:\s*(PROV_[A-Za-z0-9-]+)", buf)
                if m:
                    device = m.group(1)
                m = re.search(r"PoP Kodu\s*:\s*([A-Z0-9]+)", buf)
                if m:
                    pop = m.group(1)
                if "BLE PROVISIONING MODU ACIK" in buf:
                    started = True
                if started and device and pop:
                    break

        print()
        if device or pop:
            print("=" * 46)
            print(f"Cihaz Adi : {device or '?'}")
            print(f"PoP Kodu  : {pop or '?'}")
            print("=" * 46)
            print("Telefon uygulamasinda 'Kurulum' ekraninda bu bilgileri kullan;")
            print("Wi-Fi: Atolye / Dene.yap-56")
            print("Sunucu: http://192.168.1.102:8000  REG_KEY: 12345678910")
            return 0

        if started:
            print("[!] Kurulum modu basladi ama banner'da ad/PoP bulunamadi.")
            return 0
        print("[!] Kurulum modu baslatilamadi (banner gorulmedi).")
        print("    Kartta BOOT butonuna 3 sn basili tutarak da deneyebilirsin.")
        return 2
    finally:
        # Kapatmadan once reset hatlarini serbest birak ki kart resetlenmesin.
        try:
            ser.dtr = False
            ser.rts = False
        except Exception:
            pass
        ser.close()


if __name__ == "__main__":
    raise SystemExit(main())
