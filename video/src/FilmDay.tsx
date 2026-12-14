import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Phone } from "./Phone";
import { Fonts } from "./Fonts";
import { Icon, Logo, type, useIn } from "./ui";

/**
 * Film 5 — "Doz günlüğü".
 * Yapı olarak diğerlerinden farklı: tek bir günün zaman çizelgesi.
 * Sahne geçişi yok; üstte sabit tarih, ortada saat ve gerçek uygulama
 * ekranı, altta gün boyunca dolan bir zaman rayı var.
 */

const LIGHT = "#EFF5F3";
const INK = "#0A1512";
const TEAL = "#0F766E";
const AMBER = "#9A6400";
const MUTED = "#6B8480";

const ease = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

const win = (f: number, a: number, b: number, fade = 18) =>
  Math.min(ease(f, a, a + fade), 1 - ease(f, b - fade, b));

type Beat = {
  time: string;
  k: string;
  title: string;
  text: string;
  screen: string;
  tag: string;
  accent: string;
};

const BEATS: Beat[] = [
  {
    time: "09:00",
    k: "Sabah dozu",
    title: "Alarm çaldı.",
    text: "Tam ekran: Aldım · 10 dk ertele · Kapat. İnternet olmasa da çalar.",
    screen: "ring",
    tag: "AlarmManager · çevrimdışı",
    accent: TEAL,
  },
  {
    time: "09:02",
    k: "İşe giderken",
    title: "Tek dokunuş: Aldım.",
    text: "Telefon sunucuya /taken yazar; kutu sonraki sorguda susar, LCD ALINDI olur.",
    screen: "taken",
    tag: "POST /taken · /aldim",
    accent: TEAL,
  },
  {
    time: "13:00",
    k: "Öğle arası",
    title: "Stok haber verdi.",
    text: "Telegram: “Parol 4 gün sonra bitecek.” Kutu kapalıyken de ulaşır.",
    screen: "telegram",
    tag: "Telegram Bot API · @MediBot56_bot",
    accent: "#2A6BB5",
  },
  {
    time: "21:00",
    k: "Gece dozu",
    title: "Yarın hazır.",
    text: "Üçüncü doz kurulu, tekrar günleri seçili. Kalan stok ilaç listesinde.",
    screen: "meds",
    tag: "GET /meds?device_id=MB-…",
    accent: AMBER,
  },
];

const CARD_TOP = 0;

/* ----------------------------------------------------------- zaman rayı */

const Rail: React.FC<{ f: number; landscape: boolean; beat: number }> = ({ f, landscape, beat }) => {
  const p = ease(f, 90, 90 + BEATS.length * 320);
  return (
    <div
      style={{
        position: "absolute",
        left: landscape ? 170 : 66,
        right: landscape ? 170 : 66,
        bottom: landscape ? 62 : 130,
        height: 2,
      }}
    >
      <div style={{ position: "absolute", inset: 0, background: "rgba(10,21,18,0.12)" }} />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: `${p * 100}%`,
          background: `linear-gradient(90deg, ${TEAL}, ${TEAL})`,
        }}
      />
      {BEATS.map((b, i) => {
        const active = i === beat;
        const done = i < beat;
        const s = spring({ frame: f - (96 + i * 330), fps: 60, config: { damping: 16, stiffness: 140 } });
        return (
          <div
            key={b.time}
            style={{
              position: "absolute",
              left: `${(i / (BEATS.length - 1)) * 100}%`,
              top: -6,
              transform: "translateX(-50%)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
              opacity: Math.min(1, s),
            }}
          >
            <div
              style={{
                width: active ? 14 : 9,
                height: active ? 14 : 9,
                borderRadius: 8,
                background: active || done ? TEAL : "#CBD8D5",
                boxShadow: active ? `0 0 0 6px ${TEAL}22` : "none",
                transition: "none",
              }}
            />
            <div
              style={{
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: landscape ? 13 : 14,
                letterSpacing: 1.4,
                color: active ? INK : "#8AA09C",
                fontWeight: active ? 600 : 400,
                whiteSpace: "nowrap",
              }}
            >
              {b.time}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ------------------------------------------------------------ telegram */

const TelegramCard: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  const a = ease(f, 12, 30);
  const rows = [
    { t: "MediBot", m: "09:00 dozu alındı. Kutu sustu, LCD: ALINDI.", m2: null, c: true },
    { t: "MediBot", m: "Parol stok uyarısı: kalan 4 gün.", m2: "Bugün 3 dozdan 2'si alındı.", c: true },
    { t: "Sen", m: "/liste", m2: null, c: false },
    { t: "MediBot", m: "1 ilaç · Parol 500 mg", m2: "09:00 · 13:00 · 21:00", c: true },
    { t: "Sen", m: "/aldim 13:00", m2: null, c: false },
    { t: "MediBot", m: "Kaydedildi. Sıradaki doz 21:00.", m2: null, c: true },
  ];
  return (
    <div
      style={{
        width: landscape ? 400 : 392,
        borderRadius: 20,
        overflow: "hidden",
        background: "#FFFFFF",
        height: landscape ? 560 : 660,
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 30px 70px rgba(10,21,18,0.16), 0 0 0 1px rgba(10,21,18,0.06)",
        opacity: a,
        transform: `translateY(${(1 - a) * 16}px)`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "13px 16px",
          background: "#2A6BB5",
          color: "#fff",
        }}
      >
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            background: "rgba(255,255,255,0.18)",
            display: "grid",
            placeItems: "center",
            ...type.eyebrow(11),
            color: "#fff",
          }}
        >
          MB
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <span style={{ ...type.body(13.5), fontWeight: 700 }}>MediBot</span>
          <span style={{ fontSize: 10.5, opacity: 0.75, fontFamily: "'IBM Plex Mono', monospace" }}>
            @MediBot56_bot
          </span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: 14,
          background: "#E7EEF7",
          flex: 1,
          justifyContent: "flex-end",
          overflow: "hidden",
        }}
      >
        {rows.map((r, i) => {
          const ra = ease(f, 12 + i * 9, 26 + i * 9);
          return (
            <div
              key={i}
              style={{
                alignSelf: r.c ? "flex-start" : "flex-end",
                maxWidth: "86%",
                background: r.c ? "#fff" : "#CFE3FF",
                borderRadius: 12,
                padding: "8px 11px",
                boxShadow: "0 1px 2px rgba(10,21,18,0.08)",
                opacity: ra,
                transform: `translateY(${(1 - ra) * 8}px)`,
              }}
            >
              {r.c ? (
                <div
                  style={{
                    fontSize: 9.5,
                    fontWeight: 700,
                    color: "#2A6BB5",
                    marginBottom: 3,
                    fontFamily: "'IBM Plex Mono', monospace",
                  }}
                >
                  {r.t}
                </div>
              ) : null}
              <div style={{ ...type.body(12.5), color: INK, lineHeight: 1.38 }}>{r.m}</div>
              {r.m2 ? (
                <div style={{ ...type.body(12.5), color: "#3A4E4A", lineHeight: 1.38 }}>{r.m2}</div>
              ) : null}
            </div>
          );
        })}
        <div
          style={{
            alignSelf: "flex-start",
            fontSize: 10,
            color: "#5E7C90",
            fontFamily: "'IBM Plex Mono', monospace",
            opacity: ease(f, 70, 88),
          }}
        >
          13:00 · teslim edildi
        </div>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------- sahne */

const BeatCard: React.FC<{ b: Beat; landscape: boolean }> = ({ b, landscape }) => {
  const f = useCurrentFrame();
  const phoneW = landscape ? 306 : 400;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: landscape ? "row" : "column",
        alignItems: "center",
        justifyContent: "center",
        gap: landscape ? 84 : 26,
        paddingTop: landscape ? 30 : 20,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: landscape ? 470 : 700,
          alignItems: landscape ? "flex-start" : "center",
          textAlign: landscape ? "left" : "center",
          order: landscape ? 0 : 1,
        }}
      >
        <div style={{ ...type.eyebrow(landscape ? 11 : 11.5), color: MUTED, letterSpacing: 2.4 }}>
          {b.k}
        </div>
        <div
          style={{
            ...type.h1(landscape ? 46 : 40),
            color: INK,
            letterSpacing: -1.5,
            marginTop: 10,
            lineHeight: 1.05,
          }}
        >
          {b.title}
        </div>
        <div
          style={{
            ...type.body(landscape ? 15.5 : 15),
            color: "#41544F",
            lineHeight: 1.5,
            marginTop: 12,
            maxWidth: landscape ? 430 : 620,
          }}
        >
          {b.text}
        </div>
        <div
          style={{
            marginTop: 16,
            padding: "7px 13px",
            borderRadius: 8,
            background: "rgba(15,118,110,0.08)",
            border: "1px solid rgba(15,118,110,0.16)",
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: landscape ? 11 : 10.5,
            color: TEAL,
            whiteSpace: "nowrap",
            maxWidth: "100%",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {b.tag}
        </div>
      </div>

      <div style={{ order: landscape ? 1 : 0 }}>
        {b.screen === "telegram" ? (
          <TelegramCard landscape={landscape} />
        ) : (
          <Phone screen={b.screen} width={phoneW} shadow={0.28} />
        )}
      </div>
    </div>
  );
};

const Frame: React.FC<{ landscape: boolean }> = ({ landscape }) => {
  const f = useCurrentFrame();
  const { width } = useVideoConfig();
  const beat = Math.min(BEATS.length - 1, Math.max(0, Math.floor((f - 90) / 330)));
  const head = useIn(0, 20, 16);
  const foot = ease(f, 40, 60);

  return (
    <AbsoluteFill style={{ background: LIGHT, overflow: "hidden" }}>
      {/* zemin dokusu */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 12%, rgba(15,118,110,0.10), transparent 46%), radial-gradient(circle at 84% 82%, rgba(255,200,87,0.18), transparent 44%)",
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: "linear-gradient(rgba(10,21,18,0.035) 1px, transparent 1px)",
          backgroundSize: "100% 64px",
          maskImage: "linear-gradient(to bottom, black, transparent 78%)",
          WebkitMaskImage: "linear-gradient(to bottom, black, transparent 78%)",
        }}
      />

      {/* üst bant */}
      <div
        style={{
          ...head,
          position: "absolute",
          top: landscape ? CARD_TOP + 40 : 96,
          left: landscape ? 76 : 0,
          right: landscape ? 76 : 0,
          display: "flex",
          alignItems: "center",
          justifyContent: landscape ? "space-between" : "center",
          flexDirection: landscape ? "row" : "column",
          gap: landscape ? 20 : 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Logo size={landscape ? 34 : 32} />
          <span style={{ ...type.body(landscape ? 15 : 14), fontWeight: 700, color: INK, letterSpacing: -0.3 }}>
            MediBot
          </span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            ...type.eyebrow(landscape ? 10.5 : 10),
            color: MUTED,
            letterSpacing: 2.2,
          }}
        >
          <span>Doz günlüğü</span>
          <span style={{ width: 3, height: 3, borderRadius: 2, background: "#B9C9C5" }} />
          <span>Çarşamba, 14 Aralık</span>
        </div>
      </div>

      {/* içerik */}
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          paddingTop: landscape ? 60 : 120,
          paddingBottom: landscape ? 130 : 188,
          paddingLeft: landscape ? 120 : 0,
          paddingRight: landscape ? 120 : 0,
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            height: landscape ? 690 : 1180,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {BEATS.map((b, i) => {
            const start = 90 + i * 330;
            const o = win(f, start - 12, start + 330, 16);
            if (o <= 0.001) return null;
            const appear = ease(f, start, start + 18);
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  opacity: o,
                  transform: `translateY(${(1 - appear) * 14}px) scale(${0.985 + appear * 0.015})`,
                }}
              >
                <BeatCard b={b} landscape={landscape} />
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      <Rail f={f} landscape={landscape} beat={beat} />

      {/* alt bilgi */}
      <div
        style={{
          position: "absolute",
          right: landscape ? 76 : 36,
          bottom: landscape ? 34 : 46,
          display: "flex",
          alignItems: "center",
          gap: 7,
          opacity: 0.5,
          ...type.eyebrow(landscape ? 9.5 : 9),
          color: INK,
          letterSpacing: 1.8,
        }}
      >
        <Icon name="bell" size={landscape ? 13 : 12} color={INK} />
        4 doz · 3 hatırlatma · 1 gün
      </div>
    </AbsoluteFill>
  );
};

/* ----------------------------------------------------------------- film */

export const DAY_FRAMES = 1410;

export const FilmDay: React.FC = () => {
  const { width, height } = useVideoConfig();
  const landscape = width > height;
  return (
    <AbsoluteFill style={{ fontFamily: "Sora, sans-serif" }}>
      <Fonts />
      <Frame landscape={landscape} />
    </AbsoluteFill>
  );
};
