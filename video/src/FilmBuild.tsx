import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Box } from "./Box";
import { C } from "./Phone";
import { Fade, Glow, Grain, Icon, Logo, type, useIn, Vignette } from "./ui";
import { Fonts } from "./Fonts";

/**
 * Film 4 — "Kutunun içinde ne var?"
 * Donanım odaklı, makro çekim hissi. Parça etiketleri gerçek pinlerle
 * eşleşir: LCD I2C 0x27 (SDA 21 / SCL 22), buzzer GPIO 27, LDR kapak.
 */

const FONT_STACK = "Sora, sans-serif";
const DARK = "#060D0B";

const ease = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/* ------------------------------------------------------------------ giriş */

const Hook: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: landscape ? 16 : 22 }}>
        <div style={{ ...useIn(4, 22, 30), ...type.eyebrow(landscape ? 13 : 14), color: C.mint }}>
          Donanım
        </div>
        <div
          style={{
            ...useIn(10, 24, 40),
            ...type.h1(landscape ? 66 : 78),
            color: C.white,
            textAlign: "center",
            letterSpacing: -2.6,
            maxWidth: landscape ? 1200 : 900,
          }}
        >
          Kutunun içinde
          <br />
          <span style={{ color: C.amber }}>ne var?</span>
        </div>
        <div
          style={{
            ...useIn(24, 22, 26),
            ...type.body(landscape ? 17 : 18),
            color: "rgba(255,255,255,0.45)",
            textAlign: "center",
          }}
        >
          3D baskı gövde, ESP32, 16×2 LCD, buzzer, LDR.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ parça turu */

type Part = {
  n: string;
  t: string;
  s: string;
  /** Box SVG viewBox (320×200) içindeki konum, 0..1 */
  nx: number;
  ny: number;
  side: "l" | "r";
};

const PARTS: Part[] = [
  { n: "01", t: "16×2 LCD", s: "I2C 0x27 · SDA 21 / SCL 22", nx: 0.168, ny: 0.505, side: "l" },
  { n: "02", t: "Buzzer", s: "GPIO 27 · pasif", nx: 0.453, ny: 0.735, side: "r" },
  { n: "03", t: "Durum LED'i", s: "GPIO 26 · yeşil", nx: 0.656, ny: 0.56, side: "r" },
  { n: "04", t: "LDR kapak", s: "A0 · kapak açıldı", nx: 0.8, ny: 0.28, side: "r" },
];

const Marker: React.FC<{ part: Part; i: number; px: number; py: number }> = ({ part, i, px, py }) => {
  const f = useCurrentFrame();
  const a = ease(f, 22 + i * 10, 36 + i * 10);
  return (
    <div
      style={{
        position: "absolute",
        left: px - 15,
        top: py - 15,
        width: 30,
        height: 30,
        borderRadius: 15,
        display: "grid",
        placeItems: "center",
        background: "rgba(6,13,11,0.86)",
        border: `1.4px solid ${C.amber}`,
        boxShadow: `0 0 0 6px rgba(255,200,87,${0.12 * a}), 0 0 18px rgba(255,200,87,0.35)`,
        opacity: a,
        transform: `scale(${0.7 + a * 0.3})`,
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: 12,
        fontWeight: 700,
        color: C.amber,
        letterSpacing: 0.4,
      }}
    >
      {part.n}
    </div>
  );
};

const Legend: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: landscape ? 1120 : 70,
        right: landscape ? 100 : 70,
        top: landscape ? 330 : 1230,
        display: "grid",
        gridTemplateColumns: landscape ? "1fr" : "1fr 1fr",
        columnGap: landscape ? 0 : 26,
        rowGap: landscape ? 18 : 22,
      }}
    >
      {PARTS.map((p, i) => {
        const a = ease(f, 30 + i * 9, 46 + i * 9);
        return (
          <div
            key={p.n}
            style={{
              opacity: a,
              transform: `translateY(${(1 - a) * 14}px)`,
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              borderTop: "1px solid rgba(255,255,255,0.08)",
              paddingTop: landscape ? 12 : 14,
            }}
          >
            <span
              style={{
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: landscape ? 11 : 11.5,
                fontWeight: 700,
                color: C.amber,
                letterSpacing: 1,
                marginTop: 3,
                flex: "0 0 auto",
              }}
            >
              {p.n}
            </span>
            <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ ...type.body(landscape ? 16 : 17.5), fontWeight: 700, color: C.white }}>
                {p.t}
              </span>
              <span
                style={{
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: landscape ? 10 : 11,
                  color: "rgba(255,255,255,0.42)",
                }}
              >
                {p.s}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
};

const Anatomy: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - 4, fps, config: { damping: 18, stiffness: 70 } });
  const boxW = landscape ? 840 : 880;
  const boxH = boxW * 0.625;
  const cx = landscape ? 620 : 540;
  const cy = landscape ? 600 : 800;
  const left = cx - boxW / 2;
  const top = cy - boxH / 2;
  const rotate = interpolate(s, [0, 1], [-14, -5]);

  const head = useIn(0, 18, 24);

  return (
    <AbsoluteFill>
      <div
        style={{
          ...head,
          position: "absolute",
          top: landscape ? 56 : 140,
          left: landscape ? 100 : 0,
          right: landscape ? undefined : 0,
          textAlign: landscape ? "left" : "center",
        }}
      >
        <div style={{ ...type.eyebrow(landscape ? 12 : 13), color: C.amber, letterSpacing: 3 }}>
          Parçalar
        </div>
        <div style={{ ...type.h1(landscape ? 40 : 46), color: C.white, marginTop: 10, letterSpacing: -1.4 }}>
          Hepsi tek kartta.
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left,
          top,
          opacity: s,
          transform: `scale(${0.94 + s * 0.06})`,
          transformOrigin: "50% 50%",
          filter: "drop-shadow(0 50px 80px rgba(0,0,0,0.55))",
        }}
      >
        <Box width={boxW} rotate={rotate} tilt={6} lcd="09:00" online />
      </div>

      {PARTS.map((p, i) => (
        <Marker
          key={p.n}
          part={p}
          i={i}
          px={left + p.nx * boxW}
          py={top + p.ny * boxH}
        />
      ))}
      <Legend landscape={landscape} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------- özellikler */

const SPECS = [
  { k: "Kart", v: "ESP32 DevKit / Deneyap 1A v2" },
  { k: "Ekran", v: "16×2 karakter LCD · I2C" },
  { k: "Alarm", v: "Buzzer + yeşil LED" },
  { k: "Sensör", v: "LDR kapak algılama" },
  { k: "Haberleşme", v: "Wi-Fi STA · BLE provisioning" },
  { k: "Güç", v: "5 V USB · 3.3 V lojik" },
];

const Specs: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  const head = useIn(0, 16, 22);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: landscape ? "0 100px" : "0 60px" }}>
      <div style={{ width: "100%", maxWidth: landscape ? 1100 : 940, display: "flex", flexDirection: "column", gap: landscape ? 24 : 30 }}>
        <div style={{ ...head, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ ...type.eyebrow(landscape ? 12 : 13), color: C.mint, letterSpacing: 3 }}>Künye</div>
          <div style={{ ...type.h1(landscape ? 44 : 50), color: C.white, letterSpacing: -1.6 }}>
            Ucuz parçalar,
            <br />
            <span style={{ color: C.mint }}>ciddi iş.</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {SPECS.map((r, i) => {
            const a = ease(f, 14 + i * 7, 30 + i * 7);
            return (
              <div
                key={r.k}
                style={{
                  opacity: a,
                  transform: `translateY(${(1 - a) * 12}px)`,
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: 20,
                  padding: landscape ? "11px 0" : "13px 0",
                  borderBottom: i === SPECS.length - 1 ? "none" : "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <span style={{ ...type.eyebrow(landscape ? 10.5 : 11), color: C.amber, letterSpacing: 2, flex: "0 0 auto" }}>
                  {r.k}
                </span>
                <span
                  style={{
                    ...type.body(landscape ? 16.5 : 17),
                    color: "rgba(255,255,255,0.72)",
                    textAlign: "right",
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
            opacity: ease(f, 66, 84),
            ...type.body(landscape ? 14.5 : 15),
            color: "rgba(255,255,255,0.36)",
            textAlign: "center",
          }}
        >
          Şema ve pin tablosu: docs/technical.html
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- kapanış */

const Close: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 20, stiffness: 80 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `scale(${0.94 + s * 0.06})`, opacity: s }}>
        <Logo size={landscape ? 96 : 112} />
        <div style={{ ...type.h1(landscape ? 60 : 72), color: C.white, marginTop: 24, letterSpacing: -2.4, textAlign: "center" }}>
          Açtın, <span style={{ color: C.amber }}>gördün.</span>
        </div>
        <div style={{ ...type.body(landscape ? 17 : 18), color: "rgba(255,255,255,0.45)", marginTop: 14, textAlign: "center" }}>
          MediBot · ESP32 · 3D baskı gövde · açık kaynak
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------- film */

const SCENES: Array<{ c: React.FC<{ landscape: boolean }>; start: number; end: number }> = [
  { c: Hook, start: 0, end: 210 },
  { c: Anatomy, start: 210, end: 830 },
  { c: Specs, start: 830, end: 1220 },
  { c: Close, start: 1220, end: 1410 },
];

export const BUILD_FRAMES = 1410;

export const FilmBuild: React.FC = () => {
  const { width, height } = useVideoConfig();
  const landscape = width > height;

  return (
    <AbsoluteFill style={{ background: DARK, fontFamily: FONT_STACK }}>
      <Fonts />
      <Glow x={30} y={30} size={78} color="#0F766E" opacity={0.42} />
      <Glow x={76} y={78} size={64} color="#FFC857" opacity={0.16} />
      <Grain opacity={0.07} />
      <Vignette strength={0.46} />
      {SCENES.map((s, i) => (
        <Fade key={i} from={s.start} to={s.end}>
          <AbsoluteFill>
            <s.c landscape={landscape} />
          </AbsoluteFill>
        </Fade>
      ))}
      <div
        style={{
          position: "absolute",
          right: landscape ? 40 : 36,
          bottom: landscape ? 34 : 48,
          display: "flex",
          alignItems: "center",
          gap: 8,
          opacity: 0.4,
          ...type.eyebrow(landscape ? 9.5 : 10),
          color: C.white,
          letterSpacing: 2,
        }}
      >
        <Icon name="box" size={landscape ? 14 : 15} color={C.white} />
        MediBot donanım
      </div>
    </AbsoluteFill>
  );
};
