import React from "react";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { Box } from "./Box";
import { Phone } from "./Phone";
import { Fonts } from "./Fonts";
import { Glow, Icon, Logo, type, Vignette } from "./ui";
import {
  clamp01,
  Inside,
  Marquee,
  MovingGrid,
  packetAt,
  Punch,
  seg,
  Slam,
  snap,
  Streaks,
  Ticker,
  TypeOn,
  Whip,
} from "./motion";

/**
 * Film A — "AKIŞ" · 18 sn · 1920×1080 · 60 fps
 * Hızlı kesme: ortalama sahne 1,4 sn. Tek alarmın telefon → sunucu →
 * kutu → Telegram zincirini anlatır.
 */

const BG = "#04100E";
const MINT = "#5EEAD4";
const AMBER = "#FFC857";
const INDIGO = "#7B93FF";
const WHITE = "#F2FFFC";
const MUTED = "rgba(242,255,252,0.62)";
const W = 1920;
const H = 1080;

/* --------------------------------------------------------------- zemin */

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Glow x={50 + Math.sin(f / 70) * 16} y={50 + Math.cos(f / 90) * 14} size={78} color="#0F766E" opacity={0.45} />
      <Glow x={88} y={16} size={46} color={AMBER} opacity={0.13} />
      <MovingGrid speed={3.4} opacity={0.85} />
      <Streaks count={20} speed={44} opacity={0.14} />
      <Vignette strength={0.6} />
    </AbsoluteFill>
  );
};

/* ================================================================= 1. 0–140 */

const ActHook: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      {/* 09:00 çarpması */}
      <Inside from={0} to={26}>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
          <div
            style={{
              fontFamily: "'IBM Plex Mono', monospace",
              fontSize: 300,
              fontWeight: 600,
              color: MINT,
              letterSpacing: -14,
              lineHeight: 0.9,
              transform: `scale(${interpolate(f, [0, 7], [1.32, 1], { extrapolateRight: "clamp" })})`,
              opacity: 1,
              textShadow: `0 0 120px ${MINT}66`,
            }}
          >
            09:00
          </div>
          <div style={{ marginTop: 18 }}>
            <TypeOn text="sabah dozu · metformin 1000 mg" at={5} size={24} color={MINT} cps={4} />
          </div>
        </AbsoluteFill>
      </Inside>

      {/* İLAÇ / ZAMANI */}
      <Inside from={24} to={54}>
        <AbsoluteFill style={{ overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              top: H * 0.12,
              left: 0,
              right: 0,
              ...type.h1(260),
              color: WHITE,
              textAlign: "center",
              transform: `translateX(${(1 - seg(f, 24, 30)) * -1700}px) skewX(-10deg)`,
            }}
          >
            İLAÇ
          </div>
          <div
            style={{
              position: "absolute",
              top: H * 0.49,
              left: 0,
              right: 0,
              ...type.h1(260),
              color: AMBER,
              textAlign: "center",
              transform: `translateX(${(1 - seg(f, 27, 33)) * 1700}px) skewX(10deg)`,
            }}
          >
            ZAMANI
          </div>
        </AbsoluteFill>
      </Inside>

      {/* kutu yakın plan */}
      <Punch from={54} to={96} fromScale={1.35}>
        <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 56 }}>
          <div style={{ transform: `rotate(${interpolate(f, [54, 96], [-12, -5])}deg)` }}>
            <Box width={880} lcd="ILAC ZAMANI" online glow={1.5} tilt={6} variant="dark" screenMood="alarm" />
          </div>
          <div style={{ width: 500, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ ...type.eyebrow(14), color: AMBER, letterSpacing: 6 }}>KUTU · ESP32</div>
            <div style={{ ...type.h1(88), color: WHITE, letterSpacing: -3.2, lineHeight: 1 }}>
              16×2 LCD
              <br />
              <span style={{ color: AMBER }}>buzzer</span>
              <br />
              yeşil LED
            </div>
            <div style={{ ...type.body(20), color: MUTED }}>Mutfakta, masada, rafta — tek işi hatırlatmak.</div>
            <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
              {["5 V USB", "Wi-Fi", "BLE"].map((t) => (
                <div key={t} style={{ padding: "7px 13px", border: "1px solid rgba(255,200,87,0.3)", borderRadius: 3, ...type.eyebrow(11), color: AMBER, letterSpacing: 2 }}>
                  {t}
                </div>
              ))}
            </div>
          </div>
          <Tag x={70} y={96} text="GERÇEK DONANIM" accent={MINT} at={58} />
        </AbsoluteFill>
      </Punch>

      {/* telefon */}
      <Punch from={96} to={140} fromScale={1.24} dir={-1}>
        <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 100 }}>
          <div style={{ width: 660 }}>
            <div style={{ ...type.h1(84), color: WHITE, letterSpacing: -3 }}>
              Kutu kapalı olsa
              <br />
              <span style={{ color: MINT }}>bile çalar.</span>
            </div>
            <div style={{ ...type.body(22), color: MUTED, marginTop: 18 }}>
              AlarmManager · sunucu ve internet gerekmez
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
              {["ses", "titreşim", "tam ekran"].map((t) => (
                <div key={t} style={{ padding: "8px 14px", border: "1px solid rgba(94,234,212,0.28)", borderRadius: 3, ...type.eyebrow(11), color: MINT, letterSpacing: 2 }}>
                  {t}
                </div>
              ))}
            </div>
          </div>
          <Phone screen="ring" width={430} shadow={0.6} />
        </AbsoluteFill>
        <Tag x={W - 400} y={130} text="TELEFON · UYGULAMA" accent={MINT} at={100} right />
      </Punch>
    </AbsoluteFill>
  );
};

const Tag: React.FC<{ x: number; y: number; text: string; accent: string; at: number; right?: boolean }> = ({
  x,
  y,
  text,
  accent,
  at,
  right,
}) => {
  const f = useCurrentFrame();
  const p = clamp01((f - at) / 10);
  return (
    <div
      style={{
        position: "absolute",
        left: right ? undefined : x,
        right: right ? x : undefined,
        top: y,
        padding: "9px 16px",
        borderLeft: right ? undefined : `3px solid ${accent}`,
        borderRight: right ? `3px solid ${accent}` : undefined,
        background: "rgba(4,16,14,0.7)",
        ...type.eyebrow(13),
        color: accent,
        opacity: p,
        transform: `translateX(${(1 - p) * (right ? 26 : -26)}px)`,
      }}
    >
      {text}
    </div>
  );
};

/* ================================================================ 2. 140–260 */

const ActThree: React.FC = () => {
  const f = useCurrentFrame();
  const slide = interpolate(f, [140, 260], [90, -90]);
  const items = [
    { at: 141, label: "KUTU", sub: "ESP32 · LCD", accent: AMBER, node: <Box width={600} lcd="ALARM" online glow={1.4} variant="dark" screenMood="alarm" /> },
    { at: 145, label: "TELEFON", sub: "Android · alarm", accent: MINT, node: <Phone screen="ring" width={275} shadow={0.45} /> },
    { at: 149, label: "TELEGRAM", sub: "@MediBot56_bot", accent: INDIGO, node: <ChatMini /> },
  ];
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 96, left: 100, ...type.eyebrow(15), color: AMBER, letterSpacing: 6, opacity: seg(f, 140, 146) }}>
        ÜÇÜ AYNI ANDA
      </div>
      <div
        style={{
          position: "absolute",
          top: "52%",
          left: 0,
          right: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 84,
          transform: `translate(${slide}px, -50%)`,
        }}
      >
        {items.map((c, i) => {
          const p = clamp01((f - c.at + 9) / 9);
          const px = (f - 140) * (i === 1 ? 0.34 : i === 0 ? 0.16 : 0.5);
          return (
            <div
              key={c.label}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 16,
                opacity: clamp01(p),
                transform: `translateY(${(1 - p) * 60}px) translateX(${px}px) rotate(${
                  (1 - p) * (i === 1 ? 4 : -3) + (i === 1 ? -1.6 : 1.2)
                }deg) scale(${0.88 + p * 0.12})`,
              }}
            >
              <div style={{ height: 350, display: "flex", alignItems: "center" }}>{c.node}</div>
              <div style={{ ...type.eyebrow(13), color: c.accent, letterSpacing: 4 }}>{c.label}</div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: MUTED }}>{c.sub}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const ChatMini: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{ width: 330, borderRadius: 16, overflow: "hidden", background: "#fff", boxShadow: "0 26px 60px rgba(0,0,0,0.5)" }}>
      <div style={{ background: "#2A6BB5", color: "#fff", padding: "10px 13px", display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ width: 22, height: 22, borderRadius: 11, background: "rgba(255,255,255,0.2)", display: "grid", placeItems: "center", fontSize: 9, fontFamily: "'IBM Plex Mono', monospace" }}>MB</div>
        <span style={{ fontSize: 12.5, fontWeight: 700 }}>MediBot</span>
      </div>
      <div style={{ background: "#E7EEF7", padding: 12, display: "flex", flexDirection: "column", gap: 7, minHeight: 200 }}>
        {["09:00 · Metformin zamanı", "Aldım mı? /aldim", "Kutu: ALINDI"].map((m, i) => (
          <div key={i} style={{ alignSelf: i === 1 ? "flex-end" : "flex-start", background: i === 1 ? "#CFE3FF" : "#fff", borderRadius: 9, padding: "6px 9px", fontSize: 11, color: "#0A1512", opacity: seg(f, 6 + i * 6, 16 + i * 6) }}>
            {m}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ================================================================ 3. 260–420 */

const NODES = [
  { x: 250, title: "TELEFON", sub: "alarm · Aldım", icon: "phone" as const, accent: MINT },
  { x: 740, title: "SUNUCU", sub: "kuyruk · /taken", icon: "cloud" as const, accent: MINT },
  { x: 1230, title: "KUTU", sub: "/poll · 15 sn", icon: "box" as const, accent: AMBER },
  { x: 1700, title: "TELEGRAM", sub: "sendMessage", icon: "bell" as const, accent: INDIGO },
];

const ActChain: React.FC = () => {
  const f = useCurrentFrame();
  const y = 560;
  const cam = interpolate(f, [260, 390], [150, -150]);
  const zoom = interpolate(f, [260, 390], [1.1, 1.0]);
  const drawer = seg(f, 258, 284);
  const lineW = (NODES[3].x - 90 - (NODES[0].x + 90)) * drawer;

  const pk = [0, 1, 2, 3, 4, 5, 6];
  const t0 = (f - 258) * 0.0085;
  const path = [
    { x: NODES[0].x + 90, y },
    { x: NODES[1].x - 90, y },
    { x: NODES[1].x + 90, y },
    { x: NODES[2].x - 90, y },
    { x: NODES[2].x + 90, y },
    { x: NODES[3].x - 90, y },
  ];

  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${cam}px) scale(${zoom})` }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          <line x1={NODES[0].x + 90} y1={y} x2={NODES[0].x + 90 + lineW} y2={y} stroke="rgba(94,234,212,0.14)" strokeWidth={10} />
          <line x1={NODES[0].x + 90} y1={y} x2={NODES[0].x + 90 + lineW} y2={y} stroke={MINT} strokeWidth={3.2} strokeDasharray="14 16" opacity={0.85} />
          {pk.map((p, i) => {
            const t = ((t0 + i / pk.length) % 1 + 1) % 1;
            const pt = packetAt(path, t);
            return (
              <g key={p} opacity={drawer}>
                <circle cx={pt.x} cy={pt.y} r={40} fill={MINT} opacity={0.1} />
                <circle cx={pt.x} cy={pt.y} r={19} fill={MINT} opacity={0.3} />
                <circle cx={pt.x} cy={pt.y} r={8.5} fill="#fff" />
              </g>
            );
          })}
        </svg>

        {NODES.map((n, i) => {
          const at = 256 + i * 4;
          const p = clamp01((f - at + 8) / 8);
          const hit = Math.max(
            0,
            ...pk.map((k) => {
              const t = ((t0 + k / pk.length) % 1 + 1) % 1;
              const center = (i + 0.5) / 3;
              const d = Math.abs(t - center);
              return d < 0.014 ? 1 - d / 0.014 : 0;
            })
          );
          return (
            <div
              key={n.title}
              style={{
                position: "absolute",
                left: n.x - 160,
                top: y - 168,
                width: 320,
                height: 320,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                opacity: clamp01(p),
                transform: `scale(${0.8 + p * 0.2 + hit * 0.06})`,
              }}
            >
              <div
                style={{
                  width: 184,
                  height: 184,
                  borderRadius: 32,
                  display: "grid",
                  placeItems: "center",
                  background: "rgba(4,16,14,0.9)",
                  border: `1.5px solid ${n.accent}${hit > 0.15 ? "dd" : "3a"}`,
                  boxShadow: `0 0 ${18 + hit * 70}px ${n.accent}${hit > 0.15 ? "70" : "16"}`,
                }}
              >
                <Icon name={n.icon} size={82} color={n.accent} />
              </div>
              <div style={{ ...type.eyebrow(17), color: n.accent, letterSpacing: 4, marginTop: 6 }}>{n.title}</div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 15, color: MUTED }}>{n.sub}</div>
            </div>
          );
        })}
      </div>

      <div style={{ position: "absolute", top: 76, left: 96 }}>
        <div style={{ ...type.eyebrow(15), color: MINT, letterSpacing: 7, opacity: 1 }}>VERİ ZİNCİRİ</div>
        <div style={{ ...type.h1(88), color: WHITE, letterSpacing: -2.8, marginTop: 6, opacity: clamp01((f - 259) / 6) }}>
          Tek dokunuş, dört durak.
        </div>
      </div>

      <div style={{ position: "absolute", top: 80, right: 96, textAlign: "right", opacity: clamp01((f - 262) / 6) }}>
        <div style={{ ...type.eyebrow(11), color: "rgba(242,255,252,0.4)", letterSpacing: 4 }}>GECİKME</div>
        <Ticker to={0.4} at={262} dur={16} decimals={1} suffix=" sn" size={88} color={MINT} />
      </div>

      <div style={{ position: "absolute", bottom: 76, left: 96, right: 96, display: "flex", justifyContent: "space-between", alignItems: "flex-end", opacity: clamp01((f - 276) / 8) }}>
        <div style={{ ...type.body(19), color: MUTED, maxWidth: 980 }}>
          Telefon doğrudan sunucuya yazar:{" "}
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: MINT }}>POST /taken</span> · kutu sonraki sorguda alır.
        </div>
        <div style={{ ...type.eyebrow(11), color: "rgba(242,255,252,0.32)", letterSpacing: 3 }}>HTTP · LAN · 15 sn</div>
      </div>
    </AbsoluteFill>
  );
};

/* ================================================================ 4. 420–700 */

const BEATS = [
  { s: "scan", k: "01", t: "Cihazı bul", d: "BLE · sinyal gücü", a: MINT },
  { s: "wifi", k: "02", t: "Ağı seç", d: "2.4 GHz · tek sefer", a: MINT },
  { s: "pop", k: "03", t: "PoP doğrula", d: "7 hane · cihaz senin", a: AMBER },
  { s: "device", k: "04", t: "Cihazım", d: "çevrimiçi · bağlı", a: MINT },
  { s: "meds", k: "05", t: "İlaçlarım", d: "stok · kalan gün", a: MINT },
  { s: "alarms", k: "06", t: "Alarmlar", d: "gün · saat · tekrar", a: AMBER },
  { s: "ring", k: "07", t: "Alarm çaldı", d: "tam ekran · çevrimdışı", a: AMBER },
  { s: "taken", k: "08", t: "Aldım", d: "kutu da sustu", a: MINT },
];

/** Her ekranın altında gösterilen gerçek teknik satır. */
const BEAT_TECH = [
  "BLE scan → PROV_MB-705D91DF948C · -46 dBm",
  "POST /wifi · SSID R12 · 2.4 GHz",
  "PoP: FEVDM3C · 7 hane · cihaz sahipliği",
  "GET /device_status → online · paired",
  "GET /meds?device_id=MB-705D91DF948C",
  "09:00 · 13:00 · 21:00 · günlük",
  "AlarmManager · çevrimdışı da çalar",
  "POST /taken → kutu LCD: ALINDI",
];

const LOG_LINES = [
  { t: "09:00:01", v: "BLE scan → PROV_MB-705D… · -46 dBm", at: 0, c: MINT },
  { t: "09:00:19", v: "POST /wifi 200 · SSID=R12", at: 1, c: MINT },
  { t: "09:00:26", v: "PoP FEVDM3C doğrulandı · paired", at: 2, c: AMBER },
  { t: "09:00:31", v: "GET /device_status → online", at: 3, c: MINT },
  { t: "09:00:38", v: "GET /meds → 3 kayıt · stok 24", at: 4, c: MINT },
  { t: "09:00:44", v: "alarms: 09:00 13:00 21:00", at: 5, c: AMBER },
  { t: "09:00:52", v: "ALARM fired · local · offline ok", at: 6, c: AMBER },
  { t: "09:00:56", v: "POST /taken 200 · queue=0 · LCD=ALINDI", at: 7, c: MINT },
];

const ActMontage: React.FC = () => {
  const f = useCurrentFrame();
  const start = 390;
  const beat = 28;
  const idx = Math.max(0, Math.min(BEATS.length - 1, Math.floor((f - start) / beat)));
  const b = BEATS[idx];
  const from = start + idx * beat;
  const dir = idx % 2 === 0 ? 1 : -1;

  return (
    <AbsoluteFill>
      <Whip from={from} to={from + beat} dir={dir as 1 | -1}>
        <AbsoluteFill>
          <div
            style={{
              position: "absolute",
              left: 200,
              top: 58,
              transform: `translateY(${(f - from) * -0.5}px) rotate(${
                -1.1 + (f - from) * 0.04
              }deg) scale(${1 + (1 - seg(f, from, from + 8)) * 0.03})`,
              transformOrigin: "50% 0%",
            }}
          >
            <Phone screen={b.s} width={372} shadow={0.55} />
          </div>

          <div
            style={{
              position: "absolute",
              right: 60,
              top: 10,
              width: 560,
              height: 420,
              background: `radial-gradient(circle at 70% 40%, ${b.a}1c, transparent 68%)`,
            }}
          />

          <div style={{ position: "absolute", right: 110, top: 40, fontFamily: "'IBM Plex Mono', monospace", fontSize: 300, fontWeight: 600, lineHeight: 0.8, color: "transparent", WebkitTextStroke: `2px ${b.a}4d`, letterSpacing: -10, transform: `translateY(${(f - from) * 0.35}px)` }}>
            {b.k}
          </div>

          <div style={{ position: "absolute", right: 130, top: 210, width: 740 }}>
            <div style={{ ...type.eyebrow(13), color: b.a, letterSpacing: 6 }}>{b.k} / 08</div>
            <div style={{ ...type.h1(92), color: WHITE, letterSpacing: -3.2, lineHeight: 1.06, marginTop: 10 }}>
              {b.t}
            </div>
            <div style={{ ...type.body(22), color: MUTED, marginTop: 14 }}>{b.d}</div>

            {/* gerçek değer kartı: sağ boşluğu doldurur */}
            <div
              style={{
                marginTop: 26,
                padding: "16px 20px",
                borderRadius: 12,
                border: `1px solid ${b.a}2e`,
                background: "rgba(4,16,14,0.66)",
                display: "flex",
                alignItems: "center",
                gap: 16,
                maxWidth: 560,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: 4, background: b.a, boxShadow: `0 0 14px ${b.a}` }} />
              <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 17, color: "rgba(242,255,252,0.8)", letterSpacing: 0.2 }}>
                {BEAT_TECH[idx]}
              </span>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
              {BEATS.map((x, i) => (
                <div key={x.k} style={{ width: i === idx ? 34 : 8, height: 4, borderRadius: 2, background: i <= idx ? b.a : "rgba(242,255,252,0.16)" }} />
              ))}
            </div>
          </div>

          {/* akan olay günlüğü: sağ alt boşluğu doldurur */}
          <div
            style={{
              position: "absolute",
              right: 130,
              top: 528,
              width: 740,
              borderRadius: 12,
              border: "1px solid rgba(242,255,252,0.1)",
              background: "rgba(4,16,14,0.6)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 14px",
                borderBottom: "1px solid rgba(242,255,252,0.08)",
              }}
            >
              {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
                <span key={c} style={{ width: 8, height: 8, borderRadius: 4, background: c, opacity: 0.7 }} />
              ))}
              <span style={{ marginLeft: 6, fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: "rgba(242,255,252,0.4)" }}>
                medibot-server · events
              </span>
            </div>
            <div style={{ padding: "10px 14px 14px", display: "flex", flexDirection: "column", gap: 7 }}>
              {LOG_LINES.map((ln, i) => {
                const appear = start - 26 + i * 9;
                const p = clamp01((f - appear) / 6);
                const on = idx >= ln.at;
                if (p <= 0) return null;
                return (
                  <div
                    key={ln.t}
                    style={{
                      display: "flex",
                      gap: 12,
                      fontFamily: "'IBM Plex Mono', monospace",
                      fontSize: 13.5,
                      opacity: p * (on ? 1 : 0.34),
                      transform: `translateX(${(1 - p) * 10}px)`,
                    }}
                  >
                    <span style={{ color: "rgba(242,255,252,0.28)", flex: "0 0 auto" }}>{ln.t}</span>
                    <span style={{ color: on ? (ln.c ?? "rgba(242,255,252,0.72)") : "rgba(242,255,252,0.4)" }}>{ln.v}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ position: "absolute", bottom: 70, left: 200, right: 110 }}>
            <div style={{ display: "flex", gap: 6 }}>
              {BEATS.map((x, i) => (
                <div key={x.k} style={{ flex: 1, height: 3, background: i <= idx ? b.a : "rgba(242,255,252,0.12)", opacity: i === idx ? 1 : 0.55 }} />
              ))}
            </div>
            <div style={{ marginTop: 13, display: "flex", justifyContent: "space-between", ...type.eyebrow(10.5), color: "rgba(242,255,252,0.32)", letterSpacing: 3 }}>
              <span>KURULUM</span>
              <span style={{ color: b.a, opacity: 0.85 }}>İLAÇ · ALARM</span>
            </div>
          </div>
        </AbsoluteFill>
      </Whip>
    </AbsoluteFill>
  );
};

/* ================================================================ 5. 700–860 */

const ROWS = [
  "GET  /meds?device_id=MB-705D91DF948C  →  200",
  "GET  /device_status  →  online · paired",
  "POST /taken         →  kuyruk: /aldim",
  "GET  /poll          →  15 sn · cihaz",
  "POST /send          →  alarm olayı",
  "GET  /health        →  telegram · sqlite",
  "POST /register      →  cihaz kaydı",
  "GET  /devices       →  panel",
];

const ActProof: React.FC = () => {
  const f = useCurrentFrame();
  const base = 614;
  const scroll = (f - base) * 12;
  const activeIdx = Math.floor((f - base) / 11) % ROWS.length;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "45%", padding: "0 96px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
        <div style={{ ...type.eyebrow(13), color: MINT, letterSpacing: 6, opacity: 1 }}>ÖLÇÜLEN</div>
        {[
          { n: 3, s: " cihaz", d: "kutu · telefon · telegram", at: base - 12, a: MINT },
          { n: 1, s: " dokunuş", d: "Aldım · gerisi otomatik", at: base - 7, a: AMBER },
          { n: 0.4, s: " sn", d: "telefon → kutu gecikmesi", at: base - 2, a: MINT, dec: 1 },
        ].map((r) => (
          <div key={r.s} style={{ opacity: clamp01((f - r.at + 6) / 6), transform: `translateX(${(1 - clamp01((f - r.at + 6) / 8)) * -26}px)` }}>
            <Ticker to={r.n} at={r.at} dur={9} decimals={r.dec ?? 0} suffix={r.s} size={116} color={r.a} />
            <div style={{ ...type.body(17), color: MUTED, marginTop: 2 }}>{r.d}</div>
          </div>
        ))}
      </div>

      <div style={{ position: "absolute", right: 70, top: 0, bottom: 0, width: "49%", display: "flex", alignItems: "center", overflow: "hidden", maskImage: "linear-gradient(to bottom, transparent, black 16%, black 84%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, transparent, black 16%, black 84%, transparent)" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, transform: `translateY(${-scroll}px)` }}>
          {[...ROWS, ...ROWS, ...ROWS].map((r, i) => {
            const active = i % ROWS.length === activeIdx;
            return (
              <div key={i} style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 24, whiteSpace: "nowrap", color: active ? MINT : "rgba(242,255,252,0.26)", padding: "9px 16px", borderLeft: `2px solid ${active ? MINT : "rgba(242,255,252,0.1)"}`, background: active ? "rgba(94,234,212,0.07)" : "transparent" }}>
                {r}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ================================================================ 6. 860–1080 */

const ActOut: React.FC = () => {
  const f = useCurrentFrame();
  const t = f - 682;
  const s = clamp01(t / 7);
  const words = [
    { t: "KUR.", c: WHITE },
    { t: "ÇAL.", c: MINT },
    { t: "ALDIM.", c: AMBER },
  ];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
            transform: `translateY(${Math.sin(t / 22) * 5}px) scale(${0.92 + s * 0.08 + t * 0.00025})`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: s }}>
            <div style={{ transform: `rotate(${Math.sin(t / 26) * 3.4}deg)` }}>
              <Logo size={72} />
            </div>
            <div style={{ ...type.h1(58), color: WHITE, letterSpacing: -1.6 }}>MediBot</div>
          </div>
          <div style={{ display: "flex", gap: 26, marginTop: 10 }}>
            {words.map((w, i) => {
              const p = clamp01((f - 684 - i * 4) / 7);
              return (
                <div
                  key={w.t}
                  style={{
                    ...type.h1(132),
                    color: w.c,
                    letterSpacing: -4.5,
                    lineHeight: 1.08,
                    opacity: p,
                    transform: `translateY(${(1 - p) * 44 - Math.sin(t / 18 + i * 0.9) * 4}px)`,
                  }}
                >
                  {w.t}
                </div>
              );
            })}
          </div>
          <div style={{ ...type.body(22), color: MUTED, marginTop: 26, opacity: clamp01((f - 698) / 8) }}>
            ESP32 · Android · Telegram · açık kaynak
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 16, opacity: clamp01((f - 704) / 8) }}>
            {["tek alarm", "üç cihaz", "sıfır kurulum derdi"].map((tt, i) => {
              const pulse = 0.5 + 0.5 * Math.sin(t / 9 - i * 0.8);
              const col = i === 2 ? AMBER : MINT;
              return (
                <div
                  key={tt}
                  style={{
                    padding: "10px 18px",
                    borderRadius: 999,
                    border: `1px solid ${col}${pulse > 0.5 ? "66" : "33"}`,
                    background: `${col}${pulse > 0.5 ? "16" : "08"}`,
                    boxShadow: `0 0 ${pulse * 22}px ${col}22`,
                    ...type.eyebrow(12),
                    color: col,
                    letterSpacing: 2.4,
                  }}
                >
                  {tt}
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
      <Marquee items={["KUTU", "TELEFON", "SUNUCU", "TELEGRAM", "TEK ALARM"]} y={H - 92} size={13} speed={13} color="#04100E" bg={MINT} opacity={Math.min(0.92, clamp01((f - 694) / 8) * 0.92)} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ film */

export const FLOW2_FRAMES = 796;

export const FilmFlow2: React.FC = () => {
  return (
    <AbsoluteFill style={{ fontFamily: "Sora, sans-serif" }}>
      <Fonts />
      <Backdrop />
      <Inside from={0} to={140}>
        <ActHook />
      </Inside>
      <Inside from={140} to={260}>
        <ActThree />
      </Inside>
      <Inside from={260} to={390}>
        <ActChain />
      </Inside>
      <Inside from={390} to={614}>
        <ActMontage />
      </Inside>
      <Inside from={614} to={690}>
        <ActProof />
      </Inside>
      <Inside from={690} to={796}>
        <ActOut />
      </Inside>
      {/* kesme geçişleri: flaş yok */}
    </AbsoluteFill>
  );
};

import { useVideoConfig } from "remotion";

const Flash: React.FC<{ at: number[] }> = ({ at }) => {
  const f = useCurrentFrame();
  const v = Math.max(
    0,
    ...at.map((a) => {
      const d = Math.abs(f - a);
      return d < 3 ? (1 - d / 3) * 0.16 : 0;
    })
  );
  if (v <= 0.001) return null;
  return <AbsoluteFill style={{ background: "#DFFFF7", opacity: v, mixBlendMode: "screen" }} />;
};
