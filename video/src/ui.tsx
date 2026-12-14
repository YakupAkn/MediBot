import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "./Phone";

/** Yumuşak giriş: opacity + translateY */
export const useIn = (delay = 0, dur = 18, dist = 28) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame - delay, [0, dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const e = 1 - Math.pow(1 - p, 3);
  return { opacity: p, transform: `translateY(${(1 - e) * dist}px)` };
};

export const Fade: React.FC<{
  from: number;
  to: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ from, to, children, style }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [from, from + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(frame, [to - 12, to], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const o = Math.min(fadeIn, fadeOut);
  if (o <= 0.001) return null;
  return (
    <AbsoluteFill style={{ opacity: o, ...style }}>{children}</AbsoluteFill>
  );
};

/** Türkçe karakterleri kapsayan tipografi ölçeği */
export const type = {
  eyebrow: (size: number) => ({
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: size,
    letterSpacing: size * 0.24,
    textTransform: "uppercase" as const,
    fontWeight: 600,
  }),
  h1: (size: number) => ({
    fontFamily: "Sora, sans-serif",
    fontSize: size,
    fontWeight: 800,
    letterSpacing: -size * 0.035,
    lineHeight: 1.02,
  }),
  body: (size: number) => ({
    fontFamily: "Sora, sans-serif",
    fontSize: size,
    fontWeight: 400,
    lineHeight: 1.5,
    letterSpacing: -size * 0.006,
  }),
};

/** Yumuşak radyal ışık */
export const Glow: React.FC<{
  x?: number;
  y?: number;
  size?: number;
  color?: string;
  opacity?: number;
}> = ({ x = 50, y = 40, size = 70, color = C.teal, opacity = 0.35 }) => (
  <div
    style={{
      position: "absolute",
      left: `${x}%`,
      top: `${y}%`,
      width: `${size}%`,
      height: `${size}%`,
      transform: "translate(-50%,-50%)",
      background: `radial-gradient(circle, ${color} 0%, transparent 62%)`,
      opacity,
      filter: "blur(40px)",
      pointerEvents: "none",
    }}
  />
);

/** İnce film grain (deterministik) */
export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.055 }) => {
  const frame = useCurrentFrame();
  const seed = 71;
  let s = seed;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const circles = Array.from({ length: 90 }).map(() => ({
    cx: rnd() * 100,
    cy: rnd() * 100,
    r: 0.15 + rnd() * 0.6,
    a: 0.15 + rnd() * 0.55,
  }));
  return (
    <svg
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        opacity,
        pointerEvents: "none",
        mixBlendMode: "overlay",
      }}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <g transform={`translate(${(frame % 3) * 0.4},${(frame % 4) * 0.3})`}>
        {circles.map((c, i) => (
          <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill="#fff" opacity={c.a} />
        ))}
      </g>
    </svg>
  );
};

/** Kenarları karartan vinyet */export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.55 }) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at 50% 45%, transparent 40%, rgba(0,0,0,${strength}) 100%)`,
      pointerEvents: "none",
    }}
  />
);

/** Alt bant (lower third) */
export const LowerThird: React.FC<{
  kicker: string;
  title: string;
  dark?: boolean;
  delay?: number;
}> = ({ kicker, title, dark = true, delay = 0 }) => {
  const st = useIn(delay, 16, 22);
  return (
    <div style={{ ...st, display: "flex", flexDirection: "column", gap: 10 }}>
      <div
        style={{
          ...type.eyebrow(14),
          color: C.amber,
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <span
          style={{
            width: 28,
            height: 2,
            background: C.amber,
            display: "inline-block",
          }}
        />
        {kicker}
      </div>
      <div
        style={{
          ...type.h1(46),
          color: dark ? C.white : C.ink,
          maxWidth: 760,
        }}
      >
        {title}
      </div>
    </div>
  );
};

/** Emoji yerine kullanılan tek renk çizgi ikonlar (font sorunu yaşamaz). */
export const Icon: React.FC<{
  name: "phone" | "cloud" | "box" | "bell" | "pill" | "family" | "check";
  size: number;
  color?: string;
}> = ({ name, size, color = "#fff" }) => {
  const paths: Record<string, React.ReactNode> = {
    phone: (
      <>
        <rect x="6" y="2" width="12" height="20" rx="2.6" stroke={color} strokeWidth="1.9" fill="none" />
        <line x1="10" y1="19" x2="14" y2="19" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
      </>
    ),
    cloud: (
      <>
        <path
          d="M7 18h10.2a3.8 3.8 0 0 0 .4-7.58A5.6 5.6 0 0 0 7.1 9.7 4.2 4.2 0 0 0 7 18Z"
          stroke={color}
          strokeWidth="1.9"
          fill="none"
          strokeLinejoin="round"
        />
        <path d="M9.4 13.2 12 10.6l2.6 2.6M12 10.8V16" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    box: (
      <>
        <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" stroke={color} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <path d="M3 7.5 12 12l9-4.5M12 12v9" stroke={color} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
      </>
    ),
    bell: (
      <>
        <path d="M18 15V10a6 6 0 1 0-12 0v5l-1.8 2.4h15.6L18 15Z" stroke={color} strokeWidth="1.9" fill="none" strokeLinejoin="round" />
        <path d="M10 20a2.2 2.2 0 0 0 4 0" stroke={color} strokeWidth="1.9" strokeLinecap="round" fill="none" />
      </>
    ),
    pill: (
      <>
        <rect x="2.6" y="8" width="18.8" height="8" rx="4" stroke={color} strokeWidth="1.9" fill="none" transform="rotate(-40 12 12)" />
        <line x1="12" y1="12" x2="17" y2="7" stroke={color} strokeWidth="1.9" strokeLinecap="round" transform="rotate(-40 12 12)" />
      </>
    ),
    family: (
      <>
        <circle cx="8" cy="8" r="2.6" stroke={color} strokeWidth="1.8" fill="none" />
        <circle cx="16.6" cy="9.4" r="2.1" stroke={color} strokeWidth="1.8" fill="none" />
        <path d="M3.2 19.4a5 5 0 0 1 9.6 0M13.6 19.4a4.2 4.2 0 0 1 6.6-3" stroke={color} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </>
    ),
    check: (
      <path d="M4.5 12.5 9.5 17.5 20 7" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ),
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block", flex: "0 0 auto" }}>
      {paths[name]}
    </svg>
  );
};

export const Logo: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="18 18 72 72">
    <rect x="18" y="18" width="72" height="72" rx="18" fill={C.teal} />
    <path d="M43,40 A11,11 0 0 1 54,51 L54,60 L32,60 L32,51 A11,11 0 0 1 43,40 Z" fill="#fff" />
    <path d="M32,60 L54,60 L54,69 A11,11 0 0 1 32,69 Z" fill={C.amber} />
    <path d="M59,47 A9,9 0 0 1 68,56" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    <path d="M59,37 A19,19 0 0 1 78,56" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
  </svg>
);
