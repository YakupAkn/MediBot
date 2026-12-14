import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

export const C = {
  teal: "#0F766E",
  tealDark: "#0D5C56",
  tealDeep: "#062E2B",
  tealMid: "#125F58",
  amber: "#FFC857",
  amberDeep: "#8A6100",
  slate: "#F8FAFC",
  ink: "#0A1512",
  white: "#FFFFFF",
  mint: "#CBE9E5",
  ok: "#17B26A",
  muted: "#8FA6A2",
};

/** 360x800 ekran görüntüsünü verilen genişlikte telefon çerçevesiyle gösterir. */
export const Phone: React.FC<{
  screen: string;
  width: number;
  style?: React.CSSProperties;
  shadow?: number;
  children?: React.ReactNode;
  screenOpacity?: number;
  /** Ekran görüntüsünü üstten çapalayarak yakınlaştırır (boş alt bölgeyi kırpar). */
  zoom?: number;
  /** Dikey kaydırma oranı: 0 üst, 1 alt. */
  pan?: number;
}> = ({ screen, width, style, shadow = 0.55, children, screenOpacity = 1, zoom = 1, pan = 0 }) => {
  const ratio = 800 / 360;
  const height = width * ratio;
  const bezel = width * 0.028;
  const radius = width * 0.13;

  return (
    <div
      style={{
        width: width + bezel * 2,
        height: height + bezel * 2,
        borderRadius: radius + bezel,
        background: "linear-gradient(155deg,#2c3b38,#0c1614 42%,#1d2b28)",
        padding: bezel,
        boxShadow: `0 ${width * 0.09}px ${width * 0.22}px rgba(0,0,0,${shadow}), 0 0 0 ${Math.max(
          1,
          width * 0.004
        )}px rgba(255,255,255,0.14) inset`,
        position: "relative",
        boxSizing: "border-box",
        ...style,
      }}
    >
      <div
        style={{
          width,
          height,
          borderRadius: radius,
          overflow: "hidden",
          position: "relative",
          background: "#fff",
        }}
      >
        <Img
          src={staticFile(`screens/${screen}.png`)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
            opacity: screenOpacity,
            transform: `scale(${zoom})`,
            transformOrigin: `50% ${pan * 100}%`,
          }}
        />
        {children}
      </div>
      {/* ekran çentiği yok: gerçek ekran görüntüsü olduğu gibi gösterilir */}
    </div>
  );
};
