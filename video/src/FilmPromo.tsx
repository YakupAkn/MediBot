import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, Phone } from "./Phone";
import { Box } from "./Box";
import {
  Fade,
  Glow,
  Grain,
  Icon,
  Logo,
  LowerThird,
  Vignette,
  type,
  useIn,
} from "./ui";
import { Fonts } from "./Fonts";

const FONT_STACK = "Sora, sans-serif";

/** Koyu sinematik arka plan */
const Backdrop: React.FC<{ frame: number; landscape: boolean }> = ({ frame, landscape }) => {
  const drift = Math.sin(frame / 90) * 6;
  return (
    <AbsoluteFill style={{ background: "#04100F" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(120% 90% at 50% 0%, #0b2b28 0%, #051514 48%, #020908 100%)",
        }}
      />
      <Glow x={50 + drift} y={38} size={90} color="#12736A" opacity={0.4} />
      <Glow x={22 - drift} y={78} size={55} color="#0F766E" opacity={0.28} />
      <Glow x={82 + drift} y={70} size={45} color="#FFC857" opacity={0.09} />
      {/* ızgara çizgileri */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(63,240,196,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(63,240,196,0.055) 1px, transparent 1px)",
          backgroundSize: landscape ? "90px 90px" : "70px 70px",
          maskImage:
            "radial-gradient(ellipse at 50% 45%, black 10%, transparent 78%)",
          WebkitMaskImage:
            "radial-gradient(ellipse at 50% 45%, black 10%, transparent 78%)",
        }}
      />
    </AbsoluteFill>
  );
};

/* ------------------------------- SAHNE 1 ------------------------------- */
const Opening: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 8, fps, config: { damping: 16, stiffness: 90 } });
  const sc = 0.82 + s * 0.18;
  const ring = interpolate(frame, [0, 70], [0.4, 1.25], {
    extrapolateRight: "clamp",
  });
  const tag = useIn(34, 20, 20);

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          position: "absolute",
          width: landscape ? 520 : 640,
          height: landscape ? 520 : 640,
          borderRadius: "50%",
          border: "1px solid rgba(63,240,196,0.22)",
          transform: `scale(${ring})`,
          opacity: 1 - (ring - 0.4) * 0.6,
        }}
      />
      <div style={{ transform: `scale(${sc})`, opacity: s, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Logo size={landscape ? 150 : 190} />
        <div
          style={{
            ...type.h1(landscape ? 92 : 108),
            color: C.white,
            marginTop: landscape ? 26 : 34,
            letterSpacing: -3,
          }}
        >
          Medi<span style={{ color: C.teal }}>Bot</span>
        </div>
        <div style={{ ...tag, ...type.eyebrow(landscape ? 15 : 16), color: C.mint, marginTop: 16 }}>
          İlacını asla kaçırma
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------- SAHNE 2 ------------------------------- */
const Hero: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tin = spring({ frame: frame - 6, fps, config: { damping: 20 } });
  const rotate = interpolate(frame, [0, 150], [-16, 4]);
  const tilt = interpolate(frame, [0, 150], [10, -2]);
  const lcd = frame % 120 < 60 ? "09:00" : "09:00";
  const glow = 1 + Math.sin(frame / 22) * 0.35;

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          transform: `translateY(${(1 - tin) * 90}px) scale(${0.86 + tin * 0.14})`,
          opacity: tin,
          display: "flex",
          flexDirection: landscape ? "row" : "column",
          alignItems: "center",
          justifyContent: "center",
          gap: landscape ? 80 : 64,
          padding: landscape ? "0 70px" : "0 44px",
          width: "100%",
        }}
      >
        <Box
          width={landscape ? 660 : 880}
          rotate={rotate}
          tilt={tilt}
          glow={glow}
          lcd={lcd}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
            maxWidth: landscape ? 520 : 860,
            alignItems: landscape ? "flex-start" : "center",
            textAlign: landscape ? "left" : "center",
          }}
        >
          <div style={{ ...type.eyebrow(landscape ? 13 : 14), color: C.amber }}>
            Tek kutu · tüm düzen
          </div>
          <div style={{ ...type.h1(landscape ? 42 : 56), color: C.white }}>
            Alarm saati gelince
            <br />
            <span style={{ color: C.mint }}>ses, ışık ve bildirim</span>
          </div>
          <div
            style={{
              ...type.body(landscape ? 17 : 19),
              color: "rgba(255,255,255,0.6)",
              maxWidth: 640,
            }}
          >
            ESP32 tabanlı kutu buzzer ile çalar, LCD’de ilacın adını gösterir.
            Kutuyu açman yeterli.
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------- SAHNE 3 ------------------------------- */
const PhoneScene: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 18, stiffness: 80 } });
  const float = Math.sin(frame / 34) * 10;

  const features: Array<{ ic: "bell" | "pill" | "family"; t: string; d: string }> = [
    { ic: "bell", t: "Telefonda da çalsın", d: "Kutu kapalıyken bile alarm telefonda çalar." },
    { ic: "pill", t: "Stok takibi", d: "Kaç gün yettiğini ve bitiş tarihini gösterir." },
    { ic: "family", t: "Aile bildirimi", d: "Sen açmazsan yakınlarına haber gider." },
  ];

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          flexDirection: landscape ? "row" : "column",
          alignItems: "center",
          gap: landscape ? 90 : 56,
          transform: `translateY(${float}px)`,
          padding: landscape ? "0 90px" : "0 30px",
        }}
      >
        <div style={{ transform: `scale(${0.88 + s * 0.12}) rotate(${(1 - s) * -4}deg)`, opacity: s }}>
          <Phone screen="device" width={landscape ? 330 : 340} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: landscape ? 20 : 18, width: landscape ? 640 : 820 }}>
          <div style={{ ...type.eyebrow(landscape ? 13 : 14), color: C.amber }}>Uygulama</div>
          <div style={{ ...type.h1(landscape ? 42 : 52), color: C.white }}>
            Cebinde aynı<br />
            <span style={{ color: C.mint }}>alarm düzeni</span>
          </div>
          {features.map((f, i) => {
            const st = useIn(14 + i * 12, 16, 20);
            return (
              <div
                key={f.t}
                style={{
                  ...st,
                  display: "flex",
                  gap: 16,
                  alignItems: "flex-start",
                  background: "rgba(255,255,255,0.045)",
                  border: "1px solid rgba(63,240,196,0.13)",
                  borderRadius: 18,
                  padding: landscape ? "14px 18px" : "16px 20px",
                }}
              >
                <div style={{ fontSize: landscape ? 24 : 28, lineHeight: 1 }}>
                    <Icon name={f.ic} size={landscape ? 24 : 26} color={C.amber} />
                  </div>
                <div>
                  <div style={{ ...type.body(landscape ? 17 : 19), fontWeight: 700 as const, color: C.white }}>{f.t}</div>
                  <div style={{ ...type.body(landscape ? 13.5 : 15), color: "rgba(255,255,255,0.55)", marginTop: 3 }}>{f.d}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------- SAHNE 4 ------------------------------- */
const SyncScene: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 18 } });
  const pulse = (frame % 70) / 70;

  const Node: React.FC<{
    icon: "phone" | "cloud" | "box";
    label: string;
    sub: string;
    delay: number;
    size: number;
    accent?: string;
  }> = ({ icon, label, sub, delay, size, accent = C.teal }) => {
    const st = useIn(delay, 16, 30);
    return (
      <div style={{ ...st, display: "flex", flexDirection: "column", alignItems: "center", gap: 9, width: size + 26 }}>
        <div
          style={{
            width: size,
            height: size,
            borderRadius: size * 0.26,
            background: `linear-gradient(160deg, ${accent}33, rgba(255,255,255,0.04))`,
            border: `1.4px solid ${accent}66`,
            display: "grid",
            placeItems: "center",
          }}
        >
          <Icon name={icon} size={size * 0.42} color="#fff" />
        </div>
        <div style={{ ...type.body(landscape ? 14.5 : 16), fontWeight: 700, color: C.white, textAlign: "center" }}>
          {label}
        </div>
        <div style={{ ...type.body(landscape ? 12.5 : 13), color: "rgba(255,255,255,0.5)", textAlign: "center", marginTop: -4 }}>
          {sub}
        </div>
      </div>
    );
  };

  const Arrow: React.FC<{ landscape: boolean }> = ({ landscape }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.75, marginBottom: landscape ? 40 : 52 }}>
      <div style={{ width: landscape ? 54 : 22, height: 2, background: `linear-gradient(90deg, ${C.teal}00, ${C.teal})` }} />
      <div style={{ width: 7, height: 7, borderRadius: 4, background: C.teal, boxShadow: `0 0 12px ${C.teal}` }} />
      <div style={{ width: landscape ? 54 : 22, height: 2, background: `linear-gradient(90deg, ${C.teal}, ${C.teal}00)` }} />
    </div>
  );

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        padding: landscape ? "0 90px" : "0 34px",
      }}
    >
      <div
        style={{
          transform: `scale(${0.92 + s * 0.08})`,
          opacity: s,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: landscape ? 44 : 34,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <div style={{ ...type.eyebrow(landscape ? 13 : 14), color: C.amber }}>
            Tek dokunuş · iki taraf
          </div>
          <div
            style={{
              ...type.h1(landscape ? 44 : 52),
              color: C.white,
              textAlign: "center",
              maxWidth: landscape ? 900 : 780,
            }}
          >
            “Aldım” dedin,
            <br />
            <span style={{ color: C.mint }}>kutu da sustu</span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: landscape ? 20 : 18,
          }}
        >
          <Node icon="phone" label="Telefon" sub="Aldım’a dokundun" delay={10} accent={C.amber} size={landscape ? 104 : 146} />
          <Arrow landscape />
          <Node icon="cloud" label="Sunucu" sub="/taken → kuyruk" delay={22} size={landscape ? 104 : 146} />
          <Arrow landscape />
          <Node icon="box" label="Kutu" sub="Alarm kapandı · ALINDI" delay={34} accent={C.ok} size={landscape ? 104 : 146} />
        </div>

        <div
          style={{
            ...type.body(landscape ? 16 : 17),
            color: "rgba(255,255,255,0.55)",
            textAlign: "center",
            maxWidth: landscape ? 760 : 700,
            lineHeight: 1.55,
          }}
        >
          Telefondan tek dokunuş yeter — kuyruktaki komut kutunun bir sonraki
          sorgusunda uygulanır, LCD <span style={{ color: C.mint, fontWeight: 700 }}>ALINDI</span> olur.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------- SAHNE 5 ------------------------------- */
const Closing: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 6, fps, config: { damping: 15 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `scale(${0.9 + s * 0.1})`, opacity: s }}>
        <Logo size={landscape ? 110 : 132} />
        <div style={{ ...type.h1(landscape ? 58 : 72), color: C.white, marginTop: 22, textAlign: "center" }}>
          Sağlığın,<br />
          <span style={{ color: C.mint }}>zamanında.</span>
        </div>
        <div
          style={{
            ...type.body(landscape ? 17 : 19),
            color: "rgba(255,255,255,0.6)",
            marginTop: 22,
            textAlign: "center",
            display: "flex",
            flexDirection: landscape ? "row" : "column",
            gap: landscape ? 26 : 8,
          }}
        >
          <span>t.me/MediBot56_bot</span>
          <span style={{ opacity: 0.45 }}>·</span>
          <span>github.com/YakupAkn/MediBot</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------- FİLM 1 ------------------------------- */
const SCENES = [Opening, Hero, PhoneScene, SyncScene, Closing];
const STARTS = [0, 130, 330, 640, 880];
const ENDS = [130, 330, 640, 880, 1010];

export const FilmPromo: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const landscape = width > height;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK }}>
      <Fonts />
      <Backdrop frame={frame} landscape={landscape} />
      {SCENES.map((Scene, i) => (
        <Fade key={i} from={STARTS[i]} to={ENDS[i]}>
          <AbsoluteFill
            style={{
              transform: landscape ? "scale(1.22)" : "scale(1.16)",
              transformOrigin: "50% 46%",
            }}
          >
            <Scene landscape={landscape} />
          </AbsoluteFill>
        </Fade>
      ))}
      <Vignette strength={0.38} />
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};
