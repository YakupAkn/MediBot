import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Box } from "./Box";
import { Phone } from "./Phone";
import { Fonts } from "./Fonts";
import { Glow, Icon, Logo, type, Vignette } from "./ui";
import {
  clamp01,
  Inside,
  Marquee,
  MovingGrid,
  Punch,
  seg,
  Slam,
  snap,
  Streaks,
  Ticker,
  Whip,
} from "./motion";

/**
 * Film B — "ÜRÜN"
 * Donanım + uygulama turu. Grafit zemin, amber vurgu, sert kesmeler.
 * Her sahne 0,6–1,5 sn; sürekli kamera hareketi. 1920×1080, 60 fps, 18 sn.
 */

const BG = "#0B0C0F";
const AMBER = "#FFB020";
const LIME = "#B8F24A";
const MINT = "#5EEAD4";
const WHITE = "#FAFAF7";
const MUTED = "rgba(250,250,247,0.45)";
const W = 1920;
const H = 1080;

/* --------------------------------------------------------------- zemin */

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Glow x={70 + Math.sin(f / 70) * 8} y={30} size={70} color="#3B2A06" opacity={0.55} />
      <Glow x={24} y={82} size={60} color="#0B3B36" opacity={0.4} />
      <MovingGrid color="rgba(250,250,247,0.045)" speed={3} />
      <Streaks count={16} speed={30} color={AMBER} opacity={0.1} />
      <Vignette strength={0.6} />
    </AbsoluteFill>
  );
};

const Kicker: React.FC<{ text: string; at: number; color?: string }> = ({ text, at, color = AMBER }) => {
  const f = useCurrentFrame();
  const p = seg(f, at, at + 10);
  return (
    <div
      style={{
        ...type.eyebrow(14),
        color,
        letterSpacing: 6,
        display: "flex",
        alignItems: "center",
        gap: 12,
        opacity: p,
        transform: `translateX(${(1 - p) * -18}px)`,
      }}
    >
      <span style={{ width: 34, height: 2, background: color, display: "inline-block" }} />
      {text}
    </div>
  );
};

/* ---------------------------------------------------------------- 1. perde */
/* 0–230: üç cihaz yan yana, hızla yerleşir */

const ActThree: React.FC = () => {
  const f = useCurrentFrame();
  const drift = interpolate(f, [0, 160], [70, -70]);
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: 208,
          left: 0,
          right: 0,
          height: 660,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 54,
          transform: `translateX(${drift}px) scale(${1.02 + f * 0.0016})`,
        }}
      >
        {[
          {
            at: 0,
            label: "KUTU",
            sub: "ESP32 · LCD · buzzer",
            node: <Box width={672} lcd="ILAC ZAMANI" online glow={1.3} variant="dark" screenMood="alarm" />,
            accent: AMBER,
          },
          {
            at: 3,
            label: "TELEFON",
            sub: "Android · alarm",
            node: <Phone screen="ring" width={246} shadow={0.45} />,
            accent: LIME,
          },
          {
            at: 6,
            label: "TELEGRAM",
            sub: "@MediBot56_bot",
            node: <ChatMini />,
            accent: MINT,
          },
        ].map((c) => {
          const p = clamp01((f - c.at + 12) / 10);
          return (
            <div
              key={c.label}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 22,
                opacity: clamp01(p),
                transform: `translateY(${(1 - p) * 70}px) scale(${0.9 + p * 0.1})`,
              }}
            >
              <div style={{ height: 560, display: "flex", alignItems: "center" }}>{c.node}</div>
              <div style={{ ...type.eyebrow(13), color: c.accent, letterSpacing: 4 }}>{c.label}</div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, color: MUTED }}>
                {c.sub}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ position: "absolute", top: 84, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ ...type.h1(100), color: WHITE, letterSpacing: -4, opacity: seg(f, 2, 12) }}>
          Üç cihaz, <span style={{ color: AMBER }}>tek alarm.</span>
        </div>
      </div>

      <div style={{ position: "absolute", bottom: 62, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 46, opacity: seg(f, 26, 40) }}>
        {["tek kurulum", "tek komut", "tek kayıt"].map((t, i) => (
          <div key={t} style={{ display: "flex", alignItems: "center", gap: 10, ...type.body(18), color: MUTED }}>
            <span style={{ width: 6, height: 6, borderRadius: 3, background: i === 0 ? AMBER : i === 1 ? LIME : MINT }} />
            {t}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const ChatMini: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        width: 372,
        borderRadius: 20,
        overflow: "hidden",
        background: "#fff",
        boxShadow: "0 24px 70px rgba(0,0,0,0.55)",
      }}
    >
      <div style={{ background: "#2A6BB5", color: "#fff", padding: "13px 16px", display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 28, height: 28, borderRadius: 14, background: "rgba(255,255,255,0.2)", display: "grid", placeItems: "center", fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>MB</div>
        <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
          <span style={{ fontSize: 15, fontWeight: 700 }}>MediBot</span>
          <span style={{ fontSize: 11, opacity: 0.7, fontFamily: "'IBM Plex Mono', monospace" }}>@MediBot56_bot</span>
        </div>
      </div>
      <div style={{ background: "#E7EEF7", padding: 15, display: "flex", flexDirection: "column", gap: 9, minHeight: 268 }}>
        {[
          "09:00 · Metformin 1000",
          "Aldım mı?",
          "Kutu: ALINDI ✓",
          "Stok: 28 adet · 14 gün",
        ].map((m, i) => (
          <div
            key={i}
            style={{
              alignSelf: i === 1 ? "flex-end" : "flex-start",
              background: i === 1 ? "#CFE3FF" : "#fff",
              borderRadius: 10,
              padding: "8px 11px",
              fontSize: 12.5,
              color: "#0A1512",
              opacity: seg(f, 8 + i * 7, 18 + i * 7),
            }}
          >
            {m}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------- 2. perde */
/* 230–590: kurulum, 4 adım × 90 kare */

const STEPS = [
  { s: "scan", n: "01", t: "Cihazı bul", d: "BLE taraması · sinyal gücü · 30 sn", tag: "PROV_MB-705D91DF948C", a: LIME },
  { s: "wifi", n: "02", t: "Wi-Fi'yi bağla", d: "2.4 GHz · şifre bir kez · sunucu doğrular", tag: "R12 · -46 dBm", a: MINT },
  { s: "pop", n: "03", t: "PoP'u doğrula", d: "7 hane · cihaz gerçekten senin", tag: "FEVDM3C", a: AMBER },
  { s: "device", n: "04", t: "Cihazım hazır", d: "çevrimiçi · Telegram'a bağlı", tag: "MB-705D91DF948C", a: LIME },
];

const ActSetup: React.FC = () => {
  const f = useCurrentFrame();
  const start = 160;
  const beat = 66;
  const idx = Math.max(0, Math.min(3, Math.floor((f - start) / beat)));
  const st = STEPS[idx];
  const dir = idx % 2 === 0 ? -1 : 1;

  return (
    <AbsoluteFill>
      <Whip from={start + idx * beat} to={start + (idx + 1) * beat} dir={dir as 1 | -1}>
        <AbsoluteFill>
          <div style={{ position: "absolute", left: 110, top: 96, display: "flex", flexDirection: "column", gap: 14 }}>
            <Kicker text="KURULUM" at={0} />
            <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
              <span
                style={{
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: 96,
                  fontWeight: 600,
                  color: st.a,
                  lineHeight: 0.9,
                }}
              >
                {st.n}
              </span>
              <span style={{ ...type.body(20), color: MUTED }}>/ 04</span>
            </div>
          </div>

          <div style={{ position: "absolute", left: 110, top: 330, width: 700 }}>
            <div style={{ ...type.h1(92), color: WHITE, letterSpacing: -3.4 }}>{st.t}</div>
            <div style={{ ...type.body(22), color: MUTED, marginTop: 16, maxWidth: 620 }}>{st.d}</div>
            <div
              style={{
                marginTop: 24,
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "9px 15px",
                borderRadius: 3,
                border: `1px solid ${st.a}33`,
                background: "rgba(0,0,0,0.35)",
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: 15,
                color: st.a,
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: 3, background: st.a, opacity: 0.8 }} />
              {st.tag}
            </div>
          </div>

          {/* canlı adım paneli: sol alt boşluğu doldurur */}
          <div style={{ position: "absolute", left: 110, top: 590, width: 620 }}>
            {STEPS.map((x, i) => {
              const on = i === idx;
              const done = i < idx;
              const local = (f - start - idx * beat) / beat;
              return (
                <div
                  key={x.n}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    padding: "13px 0",
                    borderTop: "1px solid rgba(250,250,247,0.07)",
                    opacity: on ? 1 : done ? 0.55 : 0.3,
                  }}
                >
                  <span
                    style={{
                      fontFamily: "'IBM Plex Mono', monospace",
                      fontSize: 13,
                      width: 26,
                      color: on ? st.a : MUTED,
                    }}
                  >
                    {x.n}
                  </span>
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 5,
                      flex: "0 0 auto",
                      background: on || done ? st.a : "rgba(250,250,247,0.25)",
                      boxShadow: on ? `0 0 12px ${st.a}` : "none",
                    }}
                  />
                  <span style={{ ...type.body(17), color: on ? WHITE : MUTED, flex: 1 }}>{x.t}</span>
                  {on && (
                    <span
                      style={{
                        width: 180,
                        height: 2,
                        background: "rgba(250,250,247,0.1)",
                        position: "relative",
                      }}
                    >
                      <span
                        style={{
                          position: "absolute",
                          inset: 0,
                          width: `${Math.min(1, local) * 100}%`,
                          background: st.a,
                        }}
                      />
                    </span>
                  )}
                  {done && <span style={{ ...type.eyebrow(10), color: st.a }}>TAMAM</span>}
                </div>
              );
            })}
          </div>

          <div
            style={{
              position: "absolute",
              right: 150,
              top: 118,
              transform: `translateY(${Math.sin((f - start) / 26) * 9}px) rotate(${
                ((f - start + idx * beat) % beat) * -0.05 + 1.4
              }deg) scale(${1 + (1 - seg(f, start + idx * beat, start + idx * beat + 12)) * 0.05})`,
              transformOrigin: "50% 0%",
            }}
          >
            <Phone screen={st.s} width={368} shadow={0.6} zoom={1.12} />
          </div>

          {/* adım şeridi */}
          <div style={{ position: "absolute", left: 110, right: 110, bottom: 70, display: "flex", gap: 12 }}>
            {STEPS.map((x, i) => (
              <div key={x.n} style={{ flex: 1 }}>
                <div style={{ height: 3, background: i <= idx ? st.a : "rgba(250,250,247,0.12)" }} />
                <div
                  style={{
                    marginTop: 12,
                    ...type.eyebrow(11),
                    color: i === idx ? WHITE : "rgba(250,250,247,0.3)",
                    letterSpacing: 2.5,
                  }}
                >
                  {x.n} {x.t}
                </div>
              </div>
            ))}
          </div>
        </AbsoluteFill>
      </Whip>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 3. perde */
/* 590–960: alarm patlaması — 5 hızlı kesme */

const Ripple: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none" }}>
      {[0, 1, 2].map((i) => {
        const p = clamp01((f - at - i * 7) / 34);
        if (p <= 0 || p >= 1) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              width: 240 + p * 900,
              height: 240 + p * 900,
              borderRadius: "50%",
              border: `2px solid ${LIME}`,
              opacity: (1 - p) * 0.55,
            }}
          />
        );
      })}
    </div>
  );
};

const ActAlarm: React.FC = () => {
  const f = useCurrentFrame();
  const t = f - 424;

  return (
    <AbsoluteFill>
      {/* 0–74: alarm ekranı */}
      <Punch from={424} to={500} fromScale={1.3}>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 90 }}>
          <Phone screen="ring" width={440} shadow={0.55} />
          <div style={{ width: 640 }}>
            <Kicker text="09:00 · TAM EKRAN" at={4} />
            <div style={{ ...type.h1(96), color: WHITE, letterSpacing: -4, marginTop: 14 }}>
              Alarm çaldı.
            </div>
            <div style={{ ...type.body(21), color: MUTED, marginTop: 16 }}>
              Ses, titreşim, tam ekran. Kutu kapalı, internet yok — yine çalar.
            </div>
            <div style={{ marginTop: 22, display: "flex", gap: 10 }}>
              {["Aldım", "10 dk ertele", "Kapat"].map((b, i) => (
                <div
                  key={b}
                  style={{
                    padding: "10px 18px",
                    borderRadius: 8,
                    background: i === 0 ? LIME : "transparent",
                    border: i === 0 ? "none" : "1px solid rgba(250,250,247,0.2)",
                    color: i === 0 ? "#0B0C0F" : MUTED,
                    ...type.eyebrow(11),
                    letterSpacing: 1.6,
                  }}
                >
                  {b}
                </div>
              ))}
            </div>

            {/* çevrimdışı dayanıklılık şeridi */}
            <div style={{ marginTop: 42, display: "flex", flexDirection: "column", width: 640 }}>
              {[
                { k: "SES", v: "kanal sesi · titreşim", on: "açık" },
                { k: "AĞ", v: "uçak modu · Wi-Fi kapalı", on: "yok" },
                { k: "KUTU", v: "prizden çekik · pilsiz", on: "kapalı" },
              ].map((r, i) => {
                const p = clamp01((f - 424 - i * 5) / 8);
                return (
                  <div
                    key={r.k}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 18,
                      padding: "13px 0",
                      borderTop: "1px solid rgba(250,250,247,0.08)",
                      opacity: p * 0.95,
                      transform: `translateX(${(1 - p) * 18}px)`,
                    }}
                  >
                    <span style={{ ...type.eyebrow(11), color: AMBER, letterSpacing: 3, width: 62 }}>{r.k}</span>
                    <span style={{ ...type.body(16), color: "rgba(250,250,247,0.55)", flex: 1 }}>{r.v}</span>
                    <span
                      style={{
                        ...type.eyebrow(10),
                        color: i === 0 ? LIME : MUTED,
                        letterSpacing: 2,
                        padding: "4px 10px",
                        borderRadius: 999,
                        border: `1px solid ${i === 0 ? LIME : "rgba(250,250,247,0.18)"}55`,
                      }}
                    >
                      {r.on}
                    </span>
                  </div>
                );
              })}
              <div
                style={{
                  marginTop: 14,
                  ...type.body(17),
                  color: LIME,
                  opacity: clamp01((f - 440) / 8),
                }}
              >
                Alarm yine çaldı — çünkü alarm cihazda, bulutta değil.
              </div>
            </div>
          </div>
        </AbsoluteFill>
      </Punch>

      {/* 78–148: dokunuş */}
      <Punch from={500} to={566} fromScale={1.22} dir={-1}>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              position: "relative",
              width: 300,
              height: 300,
              display: "grid",
              placeItems: "center",
              transform: `translateY(${Math.sin((f - 500) / 16) * 6}px)`,
            }}
          >
            <Ripple at={508} />
            <Ripple at={524} />
            <Ripple at={538} />
            <div
              style={{
                width: 168,
                height: 168,
                borderRadius: 84,
                background: LIME,
                display: "grid",
                placeItems: "center",
                transform: `scale(${seg(f, 504, 512) * 0.12 + 0.88 + (f - 500) * 0.0012})`,
                boxShadow: `0 0 100px ${LIME}66`,
              }}
            >
              <Icon name="check" size={86} color="#0B0C0F" />
            </div>
          </div>

          {/* dokunuşun bıraktığı iz: soldan sağa akan küçük adımlar */}
          <div
            style={{
              position: "absolute",
              left: 110,
              right: 110,
              top: 148,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 18,
            }}
          >
            {["parmak", "POST /taken", "kuyruk", "kutu LCD"].map((tt, i) => {
              const p = clamp01((f - 504 - i * 5) / 8);
              return (
                <div
                  key={tt}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    opacity: p * 0.9,
                    transform: `translateY(${(1 - p) * 14}px)`,
                  }}
                >
                  <span style={{ width: 7, height: 7, borderRadius: 4, background: LIME, boxShadow: `0 0 10px ${LIME}` }} />
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 14, color: "rgba(250,250,247,0.6)", letterSpacing: 0.6 }}>
                    {tt}
                  </span>
                </div>
              );
            })}
          </div>

          <div style={{ position: "absolute", left: 0, right: 0, bottom: 118, textAlign: "center" }}>
            <div style={{ ...type.h1(120), color: WHITE, letterSpacing: -5 }}>Tek dokunuş.</div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 22, color: LIME, marginTop: 8 }}>
              POST /taken · kutu 0,4 sn içinde sustu
            </div>
          </div>
        </AbsoluteFill>
      </Punch>

      {/* 152–228: paket yarışı */}
      <Punch from={566} to={634} fromScale={1.12}>
        <AbsoluteFill>
          <div style={{ position: "absolute", left: 0, right: 0, top: 104, textAlign: "center" }}>
            <div style={{ ...type.eyebrow(14), color: MINT, letterSpacing: 6 }}>SUNUCU KUYRUĞU</div>
            <div style={{ ...type.h1(72), color: WHITE, letterSpacing: -2.4, marginTop: 10 }}>
              Tek satır, dört durak.
            </div>
          </div>

          {/* düğüm kartları */}
          {[
            { x: 300, k: "TELEFON", v: "POST /taken", c: LIME },
            { x: 760, k: "SUNUCU", v: "kuyruk · sqlite", c: MINT },
            { x: 1220, k: "KUTU", v: "GET /poll · 15 sn", c: AMBER },
            { x: 1660, k: "TELEGRAM", v: "sendMessage", c: MINT },
          ].map((n, i) => {
            const p = clamp01((f - 568 - i * 5) / 8);
            return (
              <div
                key={n.k}
                style={{
                  position: "absolute",
                  left: n.x - 150,
                  top: 372,
                  width: 300,
                  padding: "20px 18px",
                  borderRadius: 14,
                  border: `1px solid ${n.c}33`,
                  background: "rgba(11,12,15,0.82)",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 22}px)`,
                }}
              >
                <div style={{ ...type.eyebrow(12), color: n.c, letterSpacing: 3.6 }}>{n.k}</div>
                <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 15, color: "rgba(250,250,247,0.62)", marginTop: 7 }}>
                  {n.v}
                </div>
              </div>
            );
          })}

          <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
            <line x1={300} y1={560} x2={1660} y2={560} stroke="rgba(94,234,212,0.18)" strokeWidth={10} />
            <line x1={300} y1={560} x2={1660} y2={560} stroke={MINT} strokeWidth={2.4} strokeDasharray="14 16" opacity={0.55} />
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const p = (t / 34 + i / 6) % 1;
              const x = 300 + p * 1360;
              return (
                <g key={i}>
                  <circle cx={x} cy={560} r={26} fill={MINT} opacity={0.1} />
                  <circle cx={x} cy={560} r={9} fill="#fff" />
                </g>
              );
            })}
            {[300, 760, 1220, 1660].map((x) => (
              <circle key={x} cx={x} cy={560} r={11} fill="#0B0C0F" stroke={MINT} strokeWidth={3} />
            ))}
            <text x={300} y={620} fill="rgba(250,250,247,0.5)" fontFamily="'IBM Plex Mono', monospace" fontSize={17} textAnchor="middle">telefon</text>
            <text x={1660} y={620} fill="rgba(250,250,247,0.5)" fontFamily="'IBM Plex Mono', monospace" fontSize={17} textAnchor="middle">kutu</text>
          </svg>

          <div style={{ position: "absolute", left: 0, right: 0, top: 700, textAlign: "center" }}>
            <div style={{ ...type.h1(100), color: WHITE, letterSpacing: -3.4 }}>
              /aldim <span style={{ color: MINT }}>kuyruğa</span> düştü.
            </div>
          </div>
        </AbsoluteFill>
      </Punch>

      {/* 232–296: kutu ALINDI + telegram */}
      <Punch from={634} to={706} fromScale={1.2} dir={-1}>
        <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 90 }}>
          <div style={{ position: "relative" }}>
            <Box width={760} lcd="ALINDI" online glow={1.5} variant="dark" screenMood="taken" />
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: -58,
                textAlign: "center",
                ...type.eyebrow(14),
                color: MINT,
                letterSpacing: 5,
              }}
            >
              EKRAN: ALINDI · BUZZER SUSTU
            </div>
          </div>
          <div style={{ width: 480, display: "flex", flexDirection: "column", gap: 16 }}>
            {[
              { t: "09:00 alındı", d: "kutu sustu" },
              { t: "Sıradaki: 13:00", d: "otomatik kuruldu" },
            ].map((r, i) => (
              <div
                key={r.t}
                style={{
                  padding: "16px 18px",
                  borderRadius: 10,
                  background: "rgba(255,176,32,0.08)",
                  borderLeft: `3px solid ${AMBER}`,
                  opacity: clamp01((f - 634 - i * 6) / 6),
                }}
              >
                <div style={{ ...type.body(26), color: WHITE, fontWeight: 700 }}>{r.t}</div>
                <div style={{ ...type.body(18), color: MUTED }}>{r.d}</div>
              </div>
            ))}
          </div>
        </AbsoluteFill>
      </Punch>

      {/* 300–370: 0.4 sn sayacı */}
      <Punch from={706} to={790} fromScale={1.1}>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 8 }}>
          <div style={{ ...type.eyebrow(15), color: MUTED, letterSpacing: 7 }}>TELEFON → KUTU</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14, transform: `scale(${1 + (f - 706) * 0.0009})` }}>
            <Ticker to={0.4} at={712} dur={22} decimals={1} size={300} color={LIME} />
            <span style={{ ...type.h1(110), color: WHITE }}>sn</span>
          </div>
          <div style={{ ...type.body(20), color: MUTED }}>sunucu kuyruğu · 15 sn poll · tek dokunuş</div>

          {/* 0 → 0,4 sn rayı */}
          <div style={{ position: "relative", width: 900, height: 56, marginTop: 46 }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 26, height: 2, background: "rgba(250,250,247,0.12)" }} />
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 26,
                height: 2,
                width: `${clamp01((f - 714) / 20) * 100}%`,
                background: LIME,
                boxShadow: `0 0 14px ${LIME}`,
              }}
            />
            {[0, 0.1, 0.2, 0.3, 0.4].map((v, i) => {
              const p = i / 4;
              const on = clamp01((f - 714 - i * 5) / 5);
              return (
                <div key={v} style={{ position: "absolute", left: `${p * 100}%`, top: 0, transform: "translateX(-50%)", textAlign: "center" }}>
                  <span
                    style={{
                      display: "block",
                      width: 9,
                      height: 9,
                      borderRadius: 5,
                      margin: "22px auto 6px",
                      background: on > 0.4 ? LIME : "rgba(250,250,247,0.3)",
                      boxShadow: on > 0.4 ? `0 0 10px ${LIME}` : "none",
                    }}
                  />
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, color: on > 0.4 ? "rgba(250,250,247,0.8)" : "rgba(250,250,247,0.3)" }}>
                    {v.toFixed(1)}
                  </span>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      </Punch>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 4. perde */
/* 960–1200: donanım künyesi, hızlı satırlar */

const SPECS = [
  { k: "KART", v: "ESP32 DevKit / Deneyap 1A v2", ic: "cloud" as const },
  { k: "EKRAN", v: "16×2 LCD · I2C 0x27", ic: "box" as const },
  { k: "ALARM", v: "buzzer GPIO 27 + yeşil LED", ic: "bell" as const },
  { k: "SENSÖR", v: "LDR kapak · A0", ic: "check" as const },
  { k: "HABERLEŞME", v: "Wi-Fi STA · BLE provisioning", ic: "phone" as const },
  { k: "GÜÇ", v: "5 V USB · 3.3 V lojik", ic: "pill" as const },
];

const ActSpecs: React.FC = () => {
  const f = useCurrentFrame();
  const base = 790;
  const rowTop = 292;
  const rowH = 196;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 110, top: 92 }}>
        <Kicker text="DONANIM KÜNYESİ" at={base} />
        <div style={{ ...type.h1(88), color: WHITE, letterSpacing: -3, marginTop: 14 }}>
          Ucuz parça, <span style={{ color: AMBER }}>ciddi iş.</span>
        </div>
      </div>

      {/* tam genişlik ayırıcılar: boşluk hissini kırar */}
      {[1, 2, 3].map((r) => (
        <div
          key={r}
          style={{
            position: "absolute",
            left: 110,
            right: 110,
            top: rowTop + r * rowH,
            height: 1,
            background: "rgba(250,250,247,0.09)",
            transform: `scaleX(${seg(f, base + 2, base + 16)})`,
            transformOrigin: "0 50%",
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: W / 2,
          top: rowTop,
          width: 1,
          height: rowH * 3,
          background: "rgba(250,250,247,0.06)",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 110,
          right: 110,
          top: rowTop,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          columnGap: 80,
          rowGap: 0,
        }}
      >
        {SPECS.map((s, i) => {
          const at = base + 4 + i * 5;
          const p = clamp01((f - at + 8) / 8);
          return (
            <div
              key={s.k}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 22,
                height: rowH,
                opacity: p,
                transform: `translateY(${(1 - p) * 20}px)`,
              }}
            >
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 14,
                  display: "grid",
                  placeItems: "center",
                  background: "rgba(255,176,32,0.09)",
                  border: "1px solid rgba(255,176,32,0.24)",
                  flex: "0 0 auto",
                }}
              >
                <Icon name={s.ic} size={28} color={AMBER} />
              </div>
              <div style={{ ...type.eyebrow(11.5), color: AMBER, letterSpacing: 2.6, width: 132, flex: "0 0 auto" }}>
                {s.k}
              </div>
              <div style={{ ...type.body(24), color: "rgba(250,250,247,0.88)" }}>{s.v}</div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          right: 110,
          bottom: 60,
          display: "flex",
          gap: 46,
          alignItems: "flex-end",
          opacity: clamp01((f - 812) / 8),
        }}
      >
        {[
          { n: 3, s: "cihaz" },
          { n: 1, s: "dokunuş" },
          { n: 24, s: "saat çalışma" },
        ].map((x) => (
          <div key={x.s} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
            <Ticker to={x.n} at={812} dur={14} size={62} color={LIME} />
            <span style={{ ...type.eyebrow(12), color: MUTED, letterSpacing: 2 }}>{x.s}</span>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 5. perde */
/* 1200–1440: kapanış */

const ActClose: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = clamp01((f - 888) / 9);
  const words = ["KUR", "ÇAL", "ALDIM"];
  const t = f - 900;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 26,
          transform: `translateY(${Math.sin(t / 22) * 5}px) scale(${0.9 + s * 0.1 + t * 0.00025})`,
          opacity: clamp01(s),
        }}
      >
        <Logo size={84} />
        <div style={{ ...type.h1(74), color: WHITE, letterSpacing: -2 }}>MediBot</div>
      </div>

      <div style={{ display: "flex", gap: 26, marginTop: 34 }}>
        {words.map((w, i) => {
          const p = clamp01((f - 894 - i * 5) / 9);
          return (
            <div
              key={w}
              style={{
                ...type.h1(104),
                color: i === 2 ? AMBER : WHITE,
                letterSpacing: -3,
                opacity: clamp01(p),
                transform: `translateY(${(1 - p) * 40 - Math.sin(t / 18 + i * 0.9) * 4}px)`,
              }}
            >
              {w}
            </div>
          );
        })}
      </div>

      <div style={{ ...type.body(20), color: MUTED, marginTop: 18 }}>
        MediBot · ESP32 · Android · Telegram · açık kaynak
      </div>

      <Marquee
        items={["KURULUM", "ALARM", "ALDIM", "STOK", "TELEGRAM"]}
        y={H - 92}
        size={13}
        speed={11}
        color="#0B0C0F"
        bg={AMBER}
        opacity={Math.min(0.92, clamp01((f - 908) / 8) * 0.92)}
      />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ film */

export const PRODUCT_FRAMES = 1010;

export const FilmProduct: React.FC = () => {
  return (
    <AbsoluteFill style={{ fontFamily: "Sora, sans-serif" }}>
      <Fonts />
      <Backdrop />
      <Inside from={0} to={160}>
        <ActThree />
      </Inside>
      <Inside from={160} to={424}>
        <ActSetup />
      </Inside>
      <Inside from={424} to={790}>
        <ActAlarm />
      </Inside>
      <Inside from={790} to={900}>
        <ActSpecs />
      </Inside>
      <Inside from={900} to={1010}>
        <ActClose />
      </Inside>
      {/* kesme geçişleri: flaş yok */}
    </AbsoluteFill>
  );
};

const Flash: React.FC<{ at: number[] }> = ({ at }) => {
  const f = useCurrentFrame();
  const v = Math.max(
    0,
    ...at.map((a) => {
      const d = Math.abs(f - a);
      return d < 3 ? (1 - d / 3) * 0.14 : 0;
    })
  );
  if (v <= 0.001) return null;
  return <AbsoluteFill style={{ background: "#FFF3DC", opacity: v, mixBlendMode: "screen" }} />;
};
