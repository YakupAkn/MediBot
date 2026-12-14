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
import { Fade, Glow, Grain, Logo, type, useIn } from "./ui";
import { Fonts } from "./Fonts";

const FONT_STACK = "Sora, sans-serif";

const LightBackdrop: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 110) * 5;
  return (
    <AbsoluteFill style={{ background: "#EFF4F3" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(110% 80% at 50% 0%, #FFFFFF 0%, #E9F0EF 45%, #DCE7E5 100%)",
        }}
      />
      <Glow x={18 + drift} y={22} size={70} color="#0F766E" opacity={0.16} />
      <Glow x={84 - drift} y={82} size={60} color="#FFC857" opacity={0.22} />
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(15,118,110,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(15,118,110,0.07) 1px, transparent 1px)",
          backgroundSize: landscape ? "80px 80px" : "64px 64px",
          maskImage: "radial-gradient(ellipse at 50% 40%, black 5%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse at 50% 40%, black 5%, transparent 75%)",
        }}
      />
    </AbsoluteFill>
  );
};

const StepBadge: React.FC<{ n: number; total: number; landscape: boolean }> = ({
  n,
  total,
  landscape,
}) => {
  const st = useIn(4, 16, 18);
  return (
    <div style={{ ...st, display: "flex", alignItems: "center", gap: 14 }}>
      <div
        style={{
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: landscape ? 54 : 62,
          fontWeight: 700,
          color: C.teal,
          letterSpacing: -2,
          lineHeight: 1,
        }}
      >
        {String(n).padStart(2, "0")}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div
          style={{
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: landscape ? 13 : 14,
            letterSpacing: 2.4,
            color: "rgba(10,21,18,0.42)",
            fontWeight: 600,
          }}
        >
          ADIM {n} / {total}
        </div>
        <div style={{ display: "flex", gap: 5 }}>
          {Array.from({ length: total }).map((_, i) => (
            <div
              key={i}
              style={{
                width: i === n - 1 ? 22 : 7,
                height: 4,
                borderRadius: 2,
                background: i <= n - 1 ? C.teal : "rgba(10,21,18,0.16)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

const TextBlock: React.FC<{
  n: number;
  total: number;
  kicker: string;
  title: React.ReactNode;
  items: string[];
  landscape: boolean;
  delay?: number;
}> = ({ n, total, kicker, title, items, landscape, delay = 0 }) => {
  const t = useIn(delay + 8, 18, 26);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: landscape ? 20 : 16,
        width: landscape ? 660 : 860,
      }}
    >
      <StepBadge n={n} total={total} landscape={landscape} />
      <div style={{ ...t }}>
        <div
          style={{
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: landscape ? 13 : 14,
            letterSpacing: 2.4,
            fontWeight: 600,
            color: C.teal,
            textTransform: "uppercase",
            marginBottom: 12,
          }}
        >
          {kicker}
        </div>
        <div style={{ ...type.h1(landscape ? 46 : 56), color: C.ink, letterSpacing: -1.6 }}>
          {title}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: landscape ? 10 : 9, marginTop: 18 }}>
          {items.map((it, i) => {
            const st = useIn(delay + 20 + i * 8, 14, 14);
            return (
              <div
                key={i}
                style={{
                  ...st,
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 11,
                  ...type.body(landscape ? 17 : 19),
                  color: "rgba(10,21,18,0.66)",
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    background: C.teal,
                    marginTop: landscape ? 9 : 10,
                    flex: "0 0 auto",
                  }}
                />
                {it}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const Intro: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 16 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `scale(${0.9 + s * 0.1})`, opacity: s, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Logo size={landscape ? 130 : 160} />
        <div style={{ ...type.h1(landscape ? 74 : 88), color: C.ink, marginTop: 24, letterSpacing: -3 }}>
          Kurulumdan <span style={{ color: C.teal }}>alarma</span>
        </div>
        <div
          style={{
            ...type.body(landscape ? 18 : 20),
            color: "rgba(10,21,18,0.55)",
            marginTop: 14,
            textAlign: "center",
            maxWidth: 640,
          }}
        >
          Kutuyu ağa bağla, ilaçlarını tanıt, alarmı kur. Hepsi tek uygulamada.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Telefon + adım metni düzeni */
const StepLayout: React.FC<{
  screen: string;
  device?: boolean;
  children: React.ReactNode;
  landscape: boolean;
  phoneWidth?: number;
}> = ({ screen, device, children, landscape, phoneWidth }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 2, fps, config: { damping: 20, stiffness: 90 } });
  const float = Math.sin(frame / 40) * 6;

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        flexDirection: landscape ? "row" : "column",
        gap: landscape ? 110 : 34,
        padding: landscape ? "0 70px" : "30px 24px 40px",
      }}
    >
      <div
        style={{
          transform: `translateY(${float}px) scale(${0.9 + s * 0.1})`,
          opacity: s,
          filter: "drop-shadow(0 40px 60px rgba(10,40,36,0.22))",
        }}
      >
        <Phone screen={screen} width={phoneWidth ?? (landscape ? 350 : 292)} />
      </div>
      {children}
    </AbsoluteFill>
  );
};

/** Cihaz kartı sahnesi (kurulum sonrası) */
const DeviceCardScene: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 2, fps, config: { damping: 18 } });
  const glow = 0.9 + Math.sin(frame / 24) * 0.3;
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        flexDirection: landscape ? "row" : "column",
        gap: landscape ? 90 : 40,
        padding: landscape ? "0 60px" : "40px 24px 60px",
      }}
    >
      <div style={{ opacity: s, transform: `scale(${0.92 + s * 0.08})` }}>
        <Box width={landscape ? 460 : 640} glow={glow} lcd="09:00" />
        <div style={{ textAlign: "center", marginTop: 16 }}>
          <div style={{ ...type.body(landscape ? 13 : 14), color: "rgba(10,21,18,0.45)", fontFamily: "'IBM Plex Mono', monospace", letterSpacing: 2 }}>
            MB-705D91DF948C
          </div>
        </div>
      </div>
      <TextBlock
        n={3}
        total={5}
        kicker="Bağlanma kodu"
        title={<>Telegram’a bağla,<br />her yerden gör.</>}
        items={[
          "Kutunun kodu uygulamada düz metin olarak görünür.",
          "Telegram’da /baglan KOD yazman yeterli.",
          "Çevrimiçi / çevrimdışı ve bağlı durumu canlı izlenir.",
        ]}
        landscape={landscape}
      />
      <div style={{ position: "absolute", bottom: landscape ? 40 : 26, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div
          style={{
            ...type.body(landscape ? 13 : 14),
            color: "rgba(10,21,18,0.42)",
            background: "rgba(255,255,255,0.7)",
            border: "1px solid rgba(15,118,110,0.15)",
            borderRadius: 999,
            padding: "7px 16px",
          }}
        >
          t.me/MediBot56_bot → /baglan K4P-9ZT
        </div>
      </div>
    </AbsoluteFill>
  );
};

const RingScene: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 2, fps, config: { damping: 18 } });
  const press = interpolate(frame, [110, 126], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const flash = interpolate(frame, [126, 150, 190], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        flexDirection: landscape ? "row" : "column",
        gap: landscape ? 100 : 40,
        padding: landscape ? "0 70px" : "40px 24px 60px",
      }}
    >
      <div style={{ position: "relative", opacity: s, transform: `scale(${0.92 + s * 0.08})`, filter: "drop-shadow(0 40px 60px rgba(10,40,36,0.24))" }}>
        <Phone screen="ring" width={landscape ? 350 : 330}>
          {/* basılan parmak halkası */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              bottom: "19.5%",
              width: 96,
              height: 96,
              marginLeft: -48,
              borderRadius: "50%",
              border: `2px solid rgba(15,118,110,${0.85 * press})`,
              boxShadow: `0 0 0 10px rgba(15,118,110,${0.13 * press})`,
              transform: `scale(${0.55 + press * 0.55})`,
              opacity: press * (1 - flash * 0.6),
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: C.white,
              opacity: flash * 0.75,
              display: "grid",
              placeItems: "center",
            }}
          >
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: "50%",
                background: C.ok,
                display: "grid",
                placeItems: "center",
                fontSize: 48,
                color: "#fff",
                opacity: flash,
                transform: `scale(${0.6 + flash * 0.4})`,
              }}
            >
              ✓
            </div>
          </div>
        </Phone>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: landscape ? 20 : 16, width: landscape ? 660 : 860 }}>
        <div
          style={{
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: landscape ? 13 : 14,
            letterSpacing: 2.4,
            fontWeight: 600,
            color: C.teal,
            textTransform: "uppercase",
          }}
        >
          Tek dokunuş
        </div>
        <div style={{ ...type.h1(landscape ? 46 : 56), color: C.ink, letterSpacing: -1.6 }}>
          “Aldım” dedin,
          <br />
          <span style={{ color: C.teal }}>kutu da sustu.</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: landscape ? 10 : 9, marginTop: 6 }}>
          {[
            "Telefon alarmı tam ekran açılır.",
            "Aldım / Ertele / Kapat — hepsi tek dokunuş.",
            "Sunucu üzerinden ESP32 alarmı da kapanır.",
          ].map((it, i) => {
            const st = useIn(24 + i * 8, 14, 14);
            return (
              <div
                key={i}
                style={{
                  ...st,
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 11,
                  ...type.body(landscape ? 17 : 19),
                  color: "rgba(10,21,18,0.66)",
                }}
              >
                <span style={{ width: 7, height: 7, borderRadius: 4, background: C.teal, marginTop: landscape ? 9 : 10, flex: "0 0 auto" }} />
                {it}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Outro: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 16 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `scale(${0.9 + s * 0.1})`, opacity: s, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Logo size={landscape ? 120 : 146} />
        <div style={{ ...type.h1(landscape ? 62 : 76), color: C.ink, marginTop: 22, textAlign: "center", letterSpacing: -2.4 }}>
          Kur, bağla, <span style={{ color: C.teal }}>unutma.</span>
        </div>
        <div style={{ ...type.body(landscape ? 17 : 19), color: "rgba(10,21,18,0.5)", marginTop: 18, textAlign: "center" }}>
          MediBot · akıllı ilaç kutusu
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SCENES_RAW: Array<{ c: React.FC<{ landscape: boolean }>; start: number; end: number }> = [
  { c: Intro, start: 0, end: 150 },
  { c: ({ landscape }) => (<StepLayout screen="scan" landscape={landscape}><TextBlock n={1} total={5} kicker="Bluetooth" title={<>Kutunu bul,<br />30 saniyede eşleş.</>} items={["Yakındaki MediBot cihazını listeler.", "Sinyal gücü ve mesafe gösterilir.", "PoP kodu cihazın gerçekten senin olduğunu doğrular."]} landscape={landscape} /></StepLayout>), start: 150, end: 480 },
  { c: ({ landscape }) => (<StepLayout screen="wifi" landscape={landscape}><TextBlock n={2} total={5} kicker="Wi-Fi" title={<>Ağını seç,<br />şifreyi bir kez gir.</>} items={["2.4 GHz ağlar listelenir.", "Kutu bağlanınca sunucu doğrular.", "Yanlış şifre ‘başarılı’ gibi görünmez."]} landscape={landscape} /></StepLayout>), start: 480, end: 800 },
  { c: DeviceCardScene, start: 800, end: 1120 },
  { c: ({ landscape }) => (<StepLayout screen="meds" landscape={landscape}><TextBlock n={4} total={5} kicker="İlaçlarım" title={<>Stok, doz,<br />bitiş tarihi.</>} items={["Her ilacın kalan günü hesaplanır.", "Azalan stok kırmızı uyarı verir.", "Tek dokunuşla o ilaca alarm kurulur."]} landscape={landscape} /></StepLayout>), start: 1120, end: 1440 },
  { c: ({ landscape }) => (<StepLayout screen="alarms" landscape={landscape}><TextBlock n={5} total={5} kicker="Alarmlar" title={<>Cihazdan bağımsız<br />telefon alarmı.</>} items={["Gün ve saat seç, tekrarı ayarla.", "Kutu kapalı olsa bile telefon çalar.", "Tam ekran alarm, bildirimden de yönetilir."]} landscape={landscape} /></StepLayout>), start: 1440, end: 1760 },
  { c: RingScene, start: 1760, end: 2120 },
  { c: Outro, start: 2120, end: 2260 },
];

/** Film 37,7 sn yerine 29,5 sn olsun: sahneleri eşit oranda sıkıştır. */
export const DEMO_FRAMES = 1770;
const K = DEMO_FRAMES / 2260;

const SCENES = SCENES_RAW.map((s) => ({
  ...s,
  start: Math.round(s.start * K),
  end: Math.round(s.end * K),
}));

export const FilmDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const landscape = width > height;
  const total = DEMO_FRAMES;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK }}>
      <Fonts />
      <LightBackdrop landscape={landscape} />
      {SCENES.map((s, i) => (
        <Fade key={i} from={s.start} to={s.end}>
          <AbsoluteFill
            style={{
              transform: landscape ? undefined : "scale(1.12)",
              transformOrigin: "50% 46%",
            }}
          >
            <s.c landscape={landscape} />
          </AbsoluteFill>
        </Fade>
      ))}
      {/* alt ilerleme çubuğu */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 5,
          background: "rgba(10,21,18,0.07)",
        }}
      >
        <div
          style={{
            width: `${(frame / total) * 100}%`,
            height: "100%",
            background: `linear-gradient(90deg, ${C.teal}, ${C.amber})`,
          }}
        />
      </div>
      <AbsoluteFill style={{ alignItems: "flex-end", justifyContent: "flex-start", padding: landscape ? 34 : 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, opacity: 0.75 }}>
          <Logo size={landscape ? 26 : 24} />
          <span style={{ ...type.body(landscape ? 13 : 12), fontWeight: 700, color: C.ink, letterSpacing: 0.4 }}>MediBot</span>
        </div>
      </AbsoluteFill>
      <Grain opacity={0.028} />
    </AbsoluteFill>
  );
};
