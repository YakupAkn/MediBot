import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/* ------------------------------------------------------------------ eğriler */

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const seg = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

export const segIn = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });

export const segIO = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

/** Hızlı oturan yay: varsayılan olarak hafif taşırır. */
export const snap = (
  f: number,
  at: number,
  fps: number,
  cfg: { damping?: number; stiffness?: number; mass?: number } = {}
) =>
  spring({
    frame: f - at,
    fps,
    config: { damping: 13, stiffness: 260, mass: 0.55, ...cfg },
  });

/** Sadece belirli kare aralığında çiz. */
export const Inside: React.FC<{
  from: number;
  to: number;
  children: React.ReactNode;
}> = ({ from, to, children }) => {
  const f = useCurrentFrame();
  if (f < from || f >= to) return null;
  return <>{children}</>;
};

/* ------------------------------------------------------------- geçişler */

/** Yatay kamçı geçiş: hızla kayar, hareket bulanıklığıyla girer/çıkar. */
export const Whip: React.FC<{
  from: number;
  to: number;
  dir?: 1 | -1;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ from, to, dir = 1, children, style }) => {
  const f = useCurrentFrame();
  if (f < from || f >= to) return null;
  const len = to - from;
  const t = Math.min(4.5, Math.max(3, len * 0.12));
  const pin = clamp01((f - from + 1) / t);
  const pout = clamp01((to - f) / t);
  const ein = 1 - Math.pow(1 - pin, 3);
  const ein2 = 1 - Math.pow(1 - pout, 3);
  const x = (1 - ein) * dir * 420 - (1 - ein2) * dir * 420;
  const blur = (1 - ein) * 2.2 + (1 - ein2) * 2.6;
  const oin = clamp01((f - from + 1) / 1.5);
  const oout = clamp01((to - f) / 1.5);
  return (
    <AbsoluteFill
      style={{
        transform: `translateX(${x}px) scale(${1 + (1 - Math.min(pin, pout)) * 0.05})`,
        opacity: Math.min(oin, oout),
        filter: blur > 0.4 ? `blur(${blur}px)` : undefined,
        ...style,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Sert kesme + yakınlaşma darbesi (hızlı montaj için). */
export const Punch: React.FC<{
  from: number;
  to: number;
  children: React.ReactNode;
  fromScale?: number;
  dir?: 1 | -1;
  style?: React.CSSProperties;
}> = ({ from, to, children, fromScale = 1.16, dir = 1, style }) => {
  const f = useCurrentFrame();
  if (f < from || f >= to) return null;
  const p = clamp01((f - from + 1) / 9);
  const e = 1 - Math.pow(1 - p, 4);
  const out = clamp01((to - f) / 7);
  return (
    <AbsoluteFill
      style={{
        transform: `scale(${fromScale - (fromScale - 1) * e + (1 - out) * 0.02}) translateX(${
          (1 - e) * dir * -40
        }px)`,
        opacity: Math.min(1, out * 3),
        ...style,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------- tipografi */

/** Kelime kelime çarparak giren başlık. */
export const Slam: React.FC<{
  text: string;
  at: number;
  size: number;
  color?: string;
  dir?: 1 | -1;
  stagger?: number;
  weight?: number;
  mono?: boolean;
  style?: React.CSSProperties;
}> = ({ text, at, size, color = "#fff", dir = 1, stagger = 3, weight = 800, mono, style }) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: `${size * 0.02}px ${size * 0.22}px`,
        justifyContent: "inherit",
        ...style,
      }}
    >
      {words.map((w, i) => {
        const p = clamp01((f - at - i * stagger) / 11);
        const e = 1 - Math.pow(1 - p, 3);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              fontFamily: mono ? "'IBM Plex Mono', monospace" : "Sora, sans-serif",
              fontWeight: weight,
              fontSize: size,
              letterSpacing: mono ? size * 0.02 : -size * 0.038,
              lineHeight: 1.02,
              color,
              opacity: p,
              transform: `translateX(${(1 - e) * dir * 90}px) translateY(${(1 - e) * 26}px) skewX(${
                (1 - e) * 9 * dir
              }deg)`,
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** Harf harf dökülen mono etiket. */
export const TypeOn: React.FC<{
  text: string;
  at: number;
  size: number;
  color?: string;
  cps?: number;
  style?: React.CSSProperties;
}> = ({ text, at, size, color = "#5EEAD4", cps = 2.2, style }) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(text.length, Math.floor((f - at) * cps)));
  return (
    <span
      style={{
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: size,
        letterSpacing: size * 0.2,
        color,
        textTransform: "uppercase",
        fontWeight: 600,
        ...style,
      }}
    >
      {text.slice(0, n)}
      <span style={{ opacity: f % 16 < 8 ? 1 : 0 }}>{n < text.length ? "▌" : ""}</span>
    </span>
  );
};

/** Sayaç: hedefe hızla koşar. */
export const Ticker: React.FC<{
  to: number;
  at: number;
  dur?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  size: number;
  color?: string;
}> = ({ to, at, dur = 20, decimals = 0, prefix = "", suffix = "", size, color = "#fff" }) => {
  const f = useCurrentFrame();
  const p = clamp01((f - at) / dur);
  const e = 1 - Math.pow(1 - p, 4);
  return (
    <span
      style={{
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: size,
        fontWeight: 600,
        color,
        fontVariantNumeric: "tabular-nums",
        letterSpacing: -size * 0.02,
      }}
    >
      {prefix}
      {(to * e).toFixed(decimals)}
      {suffix}
    </span>
  );
};

/* ---------------------------------------------------------------- efektler */

/** Yatay hız çizgileri; kameranın önünden sürekli akar. */
export const Streaks: React.FC<{
  count?: number;
  color?: string;
  speed?: number;
  opacity?: number;
  seed?: number;
}> = ({ count = 26, color = "#5EEAD4", speed = 26, opacity = 0.18, seed = 3 }) => {
  const f = useCurrentFrame();
  let s = seed;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const lines = Array.from({ length: count }).map(() => ({
    y: rnd() * 100,
    len: 8 + rnd() * 34,
    sp: 0.5 + rnd() * 1.4,
    o: 0.2 + rnd() * 0.8,
    w: 1 + rnd() * 2.2,
  }));
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        opacity,
        pointerEvents: "none",
      }}
    >
      {lines.map((l, i) => {
        const x = ((f * speed * l.sp * 0.1) % 160) - 60;
        return (
          <rect
            key={i}
            x={x}
            y={l.y}
            width={l.len}
            height={l.w * 0.09}
            fill={color}
            opacity={l.o}
            rx={0.6}
          />
        );
      })}
    </svg>
  );
};

/** Kenarlara doğru hızla akan ızgara. */
export const MovingGrid: React.FC<{ color?: string; speed?: number; opacity?: number }> = ({
  color = "rgba(94,234,212,0.10)",
  speed = 1.6,
  opacity = 1,
}) => {
  const f = useCurrentFrame();
  const ox = (f * speed) % 120;
  const oy = (f * speed * 0.6) % 120;
  return (
    <AbsoluteFill
      style={{
        opacity,
        backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
        backgroundSize: "120px 120px",
        backgroundPosition: `${-ox}px ${-oy}px`,
        maskImage: "radial-gradient(ellipse at 50% 50%, black 20%, transparent 82%)",
        WebkitMaskImage: "radial-gradient(ellipse at 50% 50%, black 20%, transparent 82%)",
      }}
    />
  );
};

/** Akan alt şerit (marquee). */
export const Marquee: React.FC<{
  items: string[];
  y?: number | string;
  size?: number;
  speed?: number;
  color?: string;
  bg?: string;
  opacity?: number;
  rotate?: number;
}> = ({ items, y = "50%", size = 16, speed = 4, color = "#04100E", bg = "#5EEAD4", opacity = 1, rotate = 0 }) => {
  const f = useCurrentFrame();
  const line = items.join("   ·   ");
  const w = line.length * size * 0.72;
  const x = -((f * speed) % w);
  return (
    <div
      style={{
        position: "absolute",
        top: y,
        left: "-10%",
        width: "120%",
        transform: `rotate(${rotate}deg)`,
        background: bg,
        padding: `${size * 0.5}px 0`,
        overflow: "hidden",
        opacity,
      }}
    >
      <div
        style={{
          display: "flex",
          whiteSpace: "nowrap",
          transform: `translateX(${x}px)`,
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: size,
          fontWeight: 600,
          letterSpacing: size * 0.12,
          color,
        }}
      >
        <span>{line}   ·   </span>
        <span>{line}   ·   </span>
        <span>{line}</span>
      </div>
    </div>
  );
};

/** Ufak parçacık paketi (veri) — hızla akar. */
export const packetAt = (
  pts: Array<{ x: number; y: number }>,
  t: number
): { x: number; y: number; ang: number } => {
  const segs = pts.length - 1;
  const total = Math.max(0.0001, t) * segs;
  const i = Math.min(segs - 1, Math.floor(total));
  const lt = total - i;
  const a = pts[i];
  const b = pts[i + 1];
  return {
    x: a.x + (b.x - a.x) * lt,
    y: a.y + (b.y - a.y) * lt,
    ang: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
  };
};

/** Hızlı montaj için ortak kare sayacı: aktif sahne indeksi. */
export const useBeat = (start: number, beat: number, total: number) => {
  const f = useCurrentFrame();
  const i = Math.floor((f - start) / beat);
  return Math.max(0, Math.min(total - 1, i));
};
