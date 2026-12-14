import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C } from "./Phone";
import { Fade, Glow, Grain, Icon, Logo, type, useIn, Vignette } from "./ui";
import { Fonts } from "./Fonts";

const FONT_STACK = "Sora, sans-serif";

/**
 * Film 3 — "Veri zinciri" (sinematik / kinetik tipografi).
 *
 * Film 1 ve 2'den farklı yapı: sabit ekran mockup'ı yerine animasyonlu
 * sistem şeması, gerçek uç nokta adları ve gerçek cihaz değerleri.
 */

const DARK = "#04100E";

const ease = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

const out = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/* ------------------------------------------------------------------ hook */

const Hook: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  const words = ["Sabah", "09:00", "ilaç", "zamanı"];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: landscape ? 20 : 28 }}>
        {words.map((w, i) => {
          const enter = ease(f, 8 + i * 11, 26 + i * 11);
          const isTime = i === 1;
          return (
            <div
              key={w}
              style={{
                opacity: enter,
                transform: `translateY(${(1 - enter) * 46}px)`,
                ...(isTime ? type.h1(landscape ? 132 : 168) : type.h1(landscape ? 62 : 78)),
                color: isTime ? C.amber : C.white,
                letterSpacing: isTime ? -6 : -2.4,
                lineHeight: 1,
              }}
            >
              {w}
            </div>
          );
        })}
        <div
          style={{
            marginTop: landscape ? 14 : 26,
            opacity: ease(f, 62, 80),
            ...type.eyebrow(landscape ? 13 : 14),
            color: "rgba(255,255,255,0.42)",
          }}
        >
          MediBot · akıllı ilaç kutusu
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- zincir */

type Pos = { x: number; y: number };

const NodeCard: React.FC<{
  pos: Pos;
  icon: "phone" | "cloud" | "box";
  title: string;
  lines: string[];
  accent: string;
  delay: number;
  landscape: boolean;
}> = ({ pos, icon, title, lines, accent, delay, landscape }) => {
  const st = useIn(delay, 20, 34);
  const w = landscape ? 300 : 290;
  return (
    <div
      style={{
        position: "absolute",
        left: pos.x - w / 2,
        top: pos.y - (landscape ? 86 : 92),
        width: w,
        ...st,
      }}
    >
      <div
        style={{
          background: "rgba(255,255,255,0.045)",
          border: `1.3px solid ${accent}3d`,
          borderRadius: 22,
          padding: landscape ? "18px 20px" : "20px 22px",
          backdropFilter: "blur(8px)",
          boxShadow: `0 24px 60px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.06)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
          <div
            style={{
              width: landscape ? 38 : 42,
              height: landscape ? 38 : 42,
              borderRadius: 12,
              display: "grid",
              placeItems: "center",
              background: `${accent}22`,
              border: `1px solid ${accent}44`,
            }}
          >
            <Icon name={icon} size={landscape ? 21 : 23} color={accent} />
          </div>
          <div style={{ ...type.body(landscape ? 17 : 18), fontWeight: 700, color: C.white }}>
            {title}
          </div>
        </div>
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
          {lines.map((l, i) => (
            <div
              key={i}
              style={{
                ...type.body(landscape ? 12.5 : 13),
                color: "rgba(255,255,255,0.52)",
                fontFamily: "'IBM Plex Mono', monospace",
                letterSpacing: -0.1,
                whiteSpace: "nowrap",
              }}
            >
              {l}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/** İki düğüm arasında akan veri paketleri */
const Link: React.FC<{
  a: Pos;
  b: Pos;
  at: number;
  accent: string;
  curved?: number;
  label?: string;
  labelOff?: number;
  landscape: boolean;
  width: number;
  height: number;
}> = ({ a, b, at, accent, curved = 0, label, labelOff, landscape, width, height }) => {
  const f = useCurrentFrame();
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 + curved;
  const path = `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
  const draw = ease(f, at, at + 26);
  const packets = [0, 1, 2];

  // Etiket: eğrinin orta noktasından normal yönde kaydırılır.
  const tMid = 0.5;
  const px = 0.25 * a.x + 0.5 * mx + 0.25 * b.x;
  const py = 0.25 * a.y + 0.5 * my + 0.25 * b.y;
  const tx = 2 * (1 - tMid) * (mx - a.x) + 2 * tMid * (b.x - mx);
  const ty = 2 * (1 - tMid) * (my - a.y) + 2 * tMid * (b.y - my);
  const tlen = Math.hypot(tx, ty) || 1;
  const off = labelOff ?? 30;
  const lx = px + (-ty / tlen) * off;
  const ly = py + (tx / tlen) * off;

  return (
    <>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <path
          d={path}
          fill="none"
          stroke={accent}
          strokeOpacity={0.16}
          strokeWidth={2.2}
          strokeDasharray="7 9"
        />
        <path
          d={path}
          fill="none"
          stroke={accent}
          strokeWidth={2.6}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={`${draw} 1`}
          style={{ filter: `drop-shadow(0 0 8px ${accent}99)` }}
        />
        {packets.map((p) => {
          const t = ((f - at - p * 22) % 78) / 78;
          if (t <= 0 || t >= 1) return null;
          // quadratic bezier noktası
          const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x;
          const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y;
          return (
            <g key={p} opacity={0.9}>
              <circle cx={x} cy={y} r={9} fill={accent} opacity={0.22} />
              <circle cx={x} cy={y} r={3.6} fill="#fff" />
            </g>
          );
        })}
      </svg>
      {label ? (
        <div
          style={{
            position: "absolute",
            left: lx,
            top: ly,
            transform: "translate(-50%, -50%)",
            opacity: ease(f, at + 8, at + 22),
            padding: landscape ? "4px 12px" : "5px 13px",
            borderRadius: 999,
            background: "rgba(4,16,14,0.82)",
            border: `1px solid ${accent}44`,
            whiteSpace: "nowrap",
            ...type.eyebrow(landscape ? 10.5 : 11),
            color: accent,
            letterSpacing: 2,
          }}
        >
          {label}
        </div>
      ) : null}
    </>
  );
};

const Chain: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const P: Record<string, Pos> = landscape
    ? {
        phone: { x: 300, y: 700 },
        server: { x: 960, y: 520 },
        box: { x: 1620, y: 700 },
        tg: { x: 1650, y: 205 },
      }
    : {
        phone: { x: 540, y: 400 },
        server: { x: 540, y: 1010 },
        box: { x: 540, y: 1618 },
        tg: { x: 872, y: 1292 },
      };

  const title = useIn(0, 18, 24);

  return (
    <AbsoluteFill>
      <div
        style={{
          ...title,
          position: "absolute",
          top: landscape ? 54 : 150,
          left: 0,
          right: 0,
          textAlign: "center",
          ...type.eyebrow(landscape ? 13 : 14),
          color: "rgba(255,255,255,0.45)",
        }}
      >
        Tek dokunuş · üç cihaz · tek komut
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: landscape ? "scale(1.16)" : "none",
          transformOrigin: "50% 50%",
        }}
      >
      <Link a={P.phone} b={P.server} at={24} accent={C.amber} label="POST /taken" landscape={landscape} width={width} height={height} />
      <Link a={P.server} b={P.box} at={48} accent={C.mint} label="/poll → /aldim" landscape={landscape} width={width} height={height} />
      <Link
        a={P.server}
        b={P.tg}
        at={72}
        accent="#7B93FF"
        label="sendMessage"
        landscape={landscape}
        width={width}
        height={height}
        curved={landscape ? -70 : 70}
        labelOff={landscape ? 30 : 28}
      />

      <NodeCard
        pos={P.phone}
        icon="phone"
        title="Telefon"
        lines={["MB-705D91DF948C", "alarm · Aldım"]}
        accent={C.amber}
        delay={8}
        landscape={landscape}
      />
      <NodeCard
        pos={P.server}
        icon="cloud"
        title="Sunucu"
        lines={["queue: /aldim", "fw 2.1.21"]}
        accent={C.mint}
        delay={20}
        landscape={landscape}
      />
      <NodeCard
        pos={P.box}
        icon="box"
        title="MediBot kutusu"
        lines={["LCD: ALINDI OK", "buzzer sustu"]}
        accent={C.ok}
        delay={32}
        landscape={landscape}
      />
      <div
        style={{
          position: "absolute",
          left: landscape ? P.tg.x - 80 : P.tg.x - 76,
          top: landscape ? P.tg.y - 20 : P.tg.y - 22,
          opacity: ease(f, 60, 80),
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(123,147,255,0.12)",
            border: "1px solid rgba(123,147,255,0.34)",
            borderRadius: 999,
            padding: "9px 20px",
            ...type.eyebrow(11),
            color: "#B9C6FF",
            letterSpacing: 1.8,
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ width: 7, height: 7, borderRadius: 4, background: "#7B93FF" }} />
          Telegram
        </div>
      </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: landscape ? 120 : 84,
          right: landscape ? 120 : 84,
          bottom: landscape ? 54 : 96,
          textAlign: "center",
          opacity: ease(f, 100, 120),
          ...type.body(landscape ? 20 : 19),
          color: "rgba(255,255,255,0.6)",
          lineHeight: 1.55,
        }}
      >
        Telefonda “Aldım” → sunucu kuyruğa{" "}
        <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: C.mint }}>/aldim</span> yazar
        {landscape ? " → " : <br />}
        kutu sonraki sorguda alır, ekranı{" "}
        <span style={{ color: C.ok, fontWeight: 700 }}>ALINDI</span> olur.
      </div>
    </AbsoluteFill>
  );
};

/* --------------------------------------------------------------- veriler */

const ROWS = [
  { k: "GET /meds?device_id=MB-…", v: "200 · 1 ilaç", c: C.ok },
  { k: "X-Panel-Key: ***********", v: "yetkili", c: C.ok },
  { k: "GET /device_status", v: "online: true", c: C.ok },
  { k: "paired", v: "true", c: C.ok },
  { k: "firmware", v: "2.1.21", c: C.amber },
  { k: "POST /taken", v: "queued: /aldim", c: C.mint },
];

const DataScene: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  const head = useIn(0, 18, 26);

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: landscape ? "0 90px" : "0 44px" }}>
      <div style={{ width: "100%", maxWidth: landscape ? 1000 : 900, display: "flex", flexDirection: "column", gap: landscape ? 22 : 26 }}>
        <div style={{ ...head, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ ...type.eyebrow(landscape ? 12 : 13), color: C.mint, letterSpacing: 3 }}>
            Gerçek veri · canlı sunucu
          </div>
          <div style={{ ...type.h1(landscape ? 46 : 54), color: C.white, letterSpacing: -1.8 }}>
            Ekranda gördüğün her sayı,
            <br />
            <span style={{ color: C.mint }}>sunucudan gelir.</span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "rgba(0,0,0,0.34)",
            border: "1px solid rgba(255,255,255,0.09)",
            borderRadius: 18,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "12px 18px",
              borderBottom: "1px solid rgba(255,255,255,0.07)",
              background: "rgba(255,255,255,0.03)",
            }}
          >
            {["#FF6B6B", "#FFC857", "#17B26A"].map((c) => (
              <span key={c} style={{ width: 10, height: 10, borderRadius: 5, background: c, opacity: 0.7 }} />
            ))}
            <span
              style={{
                marginLeft: 8,
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: landscape ? 11.5 : 12,
                color: "rgba(255,255,255,0.35)",
              }}
            >
              medibot · 10.232.22.210:8000
            </span>
          </div>

          {ROWS.map((r, i) => {
            const a = ease(f, 18 + i * 9, 34 + i * 9);
            return (
              <div
                key={r.k}
                style={{
                  opacity: a,
                  transform: `translateX(${(1 - a) * -18}px)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                  padding: landscape ? "11px 20px" : "13px 20px",
                  borderBottom: i === ROWS.length - 1 ? "none" : "1px solid rgba(255,255,255,0.045)",
                }}
              >
                <span
                  style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: landscape ? 13 : 14,
                    color: "rgba(255,255,255,0.72)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {r.k}
                </span>
                <span
                  style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: landscape ? 13 : 14,
                    fontWeight: 700,
                    color: r.c,
                    whiteSpace: "nowrap",
                  }}
                >
                  {r.v}
                </span>
              </div>
            );
          })}
        </div>

        <div
          style={{
            opacity: ease(f, 80, 100),
            ...type.body(landscape ? 15.5 : 16.5),
            color: "rgba(255,255,255,0.42)",
            textAlign: "center",
          }}
        >
          Uydurma ekran yok: uygulama bu uç noktaları doğrudan çağırır.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* --------------------------------------------------------------- kutular */

const FEATURES: Array<{ icon: "phone" | "cloud" | "box" | "bell" | "pill" | "family"; t: string; s: string }> = [
  { icon: "bell", t: "Telefon alarmı", s: "Kutu kapalıyken de çalar" },
  { icon: "pill", t: "Stok takibi", s: "Kalan gün ve bitiş tarihi" },
  { icon: "box", t: "ESP32 senkronu", s: "Tek dokunuş iki tarafı susturur" },
  { icon: "family", t: "Bakım veren", s: "Davet koduyla izleme" },
  { icon: "cloud", t: "Kendi sunucun", s: "Veri sende kalır" },
  { icon: "phone", t: "Kurulum 30 sn", s: "BLE + Wi-Fi, tek seferlik" },
];

const Features: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  const head = useIn(0, 16, 22);
  const cols = landscape ? 3 : 2;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: landscape ? "0 90px" : "0 54px" }}>
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: landscape ? 26 : 34 }}>
        <div style={{ ...head, display: "flex", flexDirection: "column", alignItems: landscape ? "flex-start" : "center", gap: 12 }}>
          <div style={{ ...type.eyebrow(landscape ? 12 : 13), color: C.amber, letterSpacing: 3 }}>
            Altı şey · tek kutuda
          </div>
          <div
            style={{
              ...type.h1(landscape ? 44 : 50),
              color: C.white,
              letterSpacing: -1.6,
              textAlign: landscape ? "left" : "center",
            }}
          >
            Kutudan fazlası.
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: landscape ? 16 : 14 }}>
          {FEATURES.map((it, i) => {
            const a = ease(f, 14 + i * 7, 30 + i * 7);
            return (
              <div
                key={it.t}
                style={{
                  opacity: a,
                  transform: `translateY(${(1 - a) * 22}px)`,
                  background: "linear-gradient(160deg, rgba(255,255,255,0.07), rgba(255,255,255,0.025))",
                  border: "1px solid rgba(255,255,255,0.09)",
                  borderRadius: 18,
                  padding: landscape ? "18px 18px" : "20px 18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                  minHeight: landscape ? 130 : 150,
                }}
              >
                <div
                  style={{
                    width: landscape ? 34 : 38,
                    height: landscape ? 34 : 38,
                    borderRadius: 11,
                    display: "grid",
                    placeItems: "center",
                    background: "rgba(203,233,229,0.1)",
                    border: "1px solid rgba(203,233,229,0.16)",
                  }}
                >
                  <Icon name={it.icon} size={landscape ? 19 : 21} color={C.mint} />
                </div>
                <div style={{ ...type.body(landscape ? 15 : 16.5), fontWeight: 700, color: C.white, marginTop: 2 }}>
                  {it.t}
                </div>
                <div style={{ ...type.body(landscape ? 12 : 12.5), color: "rgba(255,255,255,0.44)", lineHeight: 1.4 }}>
                  {it.s}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ----------------------------------------------------------------- final */

const Close: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 20, stiffness: 80 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `scale(${0.94 + s * 0.06})`, opacity: s }}>
        <Logo size={landscape ? 96 : 112} />
        <div style={{ ...type.h1(landscape ? 64 : 76), color: C.white, marginTop: 24, letterSpacing: -2.6, textAlign: "center" }}>
          İlacını <span style={{ color: C.mint }}>unutma.</span>
        </div>
        <div style={{ ...type.body(landscape ? 17 : 18), color: "rgba(255,255,255,0.45)", marginTop: 14, textAlign: "center" }}>
          MediBot · akıllı ilaç kutusu ve Android uygulaması
        </div>
        <div
          style={{
            marginTop: landscape ? 26 : 34,
            display: "flex",
            alignItems: "center",
            gap: 10,
            border: "1px solid rgba(203,233,229,0.18)",
            borderRadius: 999,
            padding: "9px 20px",
            ...type.eyebrow(landscape ? 10.5 : 11),
            color: "rgba(203,233,229,0.7)",
            letterSpacing: 2,
          }}
        >
          ESP32 · Kotlin · Python · Telegram
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ film */

const SCENES: Array<{ c: React.FC<{ landscape: boolean }>; start: number; end: number }> = [
  { c: Hook, start: 0, end: 230 },
  { c: Chain, start: 230, end: 830 },
  { c: DataScene, start: 830, end: 1230 },
  { c: Features, start: 1230, end: 1560 },
  { c: Close, start: 1560, end: 1710 },
];

export const FLOW_FRAMES = 1710;

export const FilmFlow: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const landscape = width > height;

  return (
    <AbsoluteFill style={{ background: DARK, fontFamily: FONT_STACK }}>
      <Fonts />
      <Glow x={24} y={24} size={70} color="#0F766E" opacity={0.5} />
      <Glow x={82} y={72} size={62} color="#FFC857" opacity={0.14} />
      <Glow x={54} y={104} size={70} color="#17B26A" opacity={0.16} />
      <Grain opacity={0.07} />
      <Vignette strength={0.42} />
      {SCENES.map((s, i) => (
        <Fade key={i} from={s.start} to={s.end}>
          <AbsoluteFill
            style={{
              transform: "none",
              transformOrigin: "50% 48%",
            }}
          >
            <s.c landscape={landscape} />
          </AbsoluteFill>
        </Fade>
      ))}
    </AbsoluteFill>
  );
};
