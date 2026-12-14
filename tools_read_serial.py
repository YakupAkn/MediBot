import serial, sys, time
port = sys.argv[1] if len(sys.argv) > 1 else "COM8"
seconds = float(sys.argv[2]) if len(sys.argv) > 2 else 12
s = serial.Serial(port, 115200, timeout=0.3)
s.setDTR(False); s.setRTS(True); time.sleep(0.15); s.setRTS(False); time.sleep(0.15)
end = time.time() + seconds
buf = []
while time.time() < end:
    try:
        line = s.readline()
    except Exception:
        break
    if line:
        t = line.decode("utf-8", "replace").rstrip()
        buf.append(t)
        print(t, flush=True)
s.close()
open("build/serial_log.txt", "w", encoding="utf-8").write("\n".join(buf))
