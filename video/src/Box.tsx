import React from "react";
import { C } from "./Phone";

/**
 * MediBot kutusunun kodla çizilmiş 3/4 perspektif hâli.
 * Fiziksel cihaz: 3D baskı gövde, 16x2 LCD, yeşil LED, buzzer delikleri, buton.
 *
 * `variant="dark"` koyu sahnelerde gövdeyi karartır (kontrast için),
 * `screenMood` LCD rengini değiştirir.
 */
export const Box: React.FC<{
  width: number;
  online?: boolean;
  lcd?: string;
  glow?: number;
  rotate?: number;
  tilt?: number;
  variant?: "light" | "dark";
  screenMood?: "alarm" | "taken" | "idle";
}> = ({
  width,
  online = true,
  lcd = "09:00",
  glow = 1,
  rotate = 0,
  tilt = 0,
  variant = "light",
  screenMood = "idle",
}) => {
  const h = width * 0.625;
  const dark = variant === "dark";

  const body = dark ? "#2A3735" : "#E4ECEA";
  const bodyDark = dark ? "#18211F" : "#B7C8C4";
  const bodyTop = dark ? "#3A4A47" : "#F4F9F8";
  const edge = dark ? "rgba(0,0,0,0.55)" : "rgba(9,45,41,0.30)";
  const hl = dark ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.72)";

  const screenC = online ? "#08302B" : "#1A2327";
  const lcdC =
    screenMood === "alarm"
      ? "#FFC857"
      : screenMood === "taken"
        ? "#5EEAD4"
        : online
          ? "#3FF0C4"
          : "#5A6B70";

  // LCD yazısı çerçeveye sığsın: 16 karaktere kadar 15.5px, sonrası küçülür.
  const lcdSize = Math.max(8.4, Math.min(15.5, (15.5 * 15) / Math.max(15, lcd.length)));

  return (
    <div
      style={{
        width,
        height: h,
        position: "relative",
        transform: `perspective(${width * 3.2}px) rotateY(${rotate}deg) rotateX(${tilt}deg)`,
        transformStyle: "preserve-3d",
        filter: `drop-shadow(0 ${width * 0.05}px ${width * 0.09}px rgba(0,0,0,0.55))`,
      }}
    >
      {/* ekran ışıması */}
      {online && (
        <div
          style={{
            position: "absolute",
            left: "12%",
            top: "24%",
            width: "52%",
            height: "48%",
            background: `radial-gradient(circle, ${lcdC} 0%, transparent 66%)`,
            opacity: 0.3 * glow,
            filter: `blur(${width * 0.045}px)`,
            pointerEvents: "none",
            zIndex: 2,
          }}
        />
      )}
      <svg
        width={width}
        height={h}
        viewBox="0 0 320 200"
        style={{ position: "relative", overflow: "visible", display: "block" }}
      >
        <defs>
          <linearGradient id="bFront" x1="0" y1="0" x2="0.22" y2="1">
            <stop offset="0%" stopColor={dark ? "#41524F" : "#F2F8F6"} />
            <stop offset="34%" stopColor={body} />
            <stop offset="100%" stopColor={bodyDark} />
          </linearGradient>
          <linearGradient id="bTop" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stopColor={dark ? "#4A5C59" : "#FFFFFF"} />
            <stop offset="100%" stopColor={bodyTop} />
          </linearGradient>
          <linearGradient id="bSide" x1="0" y1="0" x2="1" y2="0.35">
            <stop offset="0%" stopColor={bodyDark} />
            <stop offset="100%" stopColor={dark ? "#0F1816" : "#96ABA7"} />
          </linearGradient>
          <radialGradient id="bShadow">
            <stop offset="0%" stopColor="rgba(2,10,9,0.55)" />
            <stop offset="65%" stopColor="rgba(2,10,9,0.20)" />
            <stop offset="100%" stopColor="rgba(2,10,9,0)" />
          </radialGradient>
          <linearGradient id="bScreen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={online ? "#0A3B34" : "#202A2E"} />
            <stop offset="100%" stopColor={screenC} />
          </linearGradient>
          <linearGradient id="bSheen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0.30)" />
            <stop offset="28%" stopColor="rgba(255,255,255,0.06)" />
            <stop offset="60%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
          </linearGradient>
        </defs>

        {/* yer gölgesi */}
        <ellipse cx="166" cy="182" rx="128" ry="18" fill="url(#bShadow)" />

        {/* sol yan (gövde kalınlığı) */}
        <path
          d="M40 74 L40 158 L64 140 L64 54 Z"
          fill="url(#bSide)"
          stroke={edge}
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* üst yüz / kapak */}
        <path
          d="M40 74 L64 54 L272 54 L248 74 Z"
          fill="url(#bTop)"
          stroke={edge}
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* kapak ortası kabartma tutamak */}
        <path
          d="M120 64 L136 57 L216 57 L202 64 Z"
          fill="rgba(0,0,0,0.14)"
          stroke="rgba(0,0,0,0.18)"
          strokeWidth="0.8"
        />

        {/* ön yüz */}
        <path
          d="M40 74 L248 74 L248 158 L40 158 Z"
          fill="url(#bFront)"
          stroke={edge}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* cam parlaması */}
        <path d="M40 74 L248 74 L248 158 L40 158 Z" fill="url(#bSheen)" opacity="0.5" style={{ mixBlendMode: "overlay" }} />

        {/* kapak birleşim çizgisi */}
        <line x1="40" y1="88" x2="248" y2="88" stroke={edge} strokeWidth="0.9" opacity="0.55" />
        <line x1="40" y1="90.5" x2="248" y2="90.5" stroke={hl} strokeWidth="1.2" opacity="0.5" />

        {/* LCD çerçeve */}
        <rect x="58" y="98" width="128" height="41" rx="5" fill="#050C0B" opacity="0.95" />
        <rect x="61" y="101" width="122" height="35" rx="3.2" fill="url(#bScreen)" />
        {/* LCD içerik */}
        <text
          x={122}
          y={123.5}
          fill={lcdC}
          fontFamily="'IBM Plex Mono', monospace"
          fontSize={lcdSize}
          fontWeight="700"
          letterSpacing={lcdSize > 12 ? "0.9" : "0.2"}
          textAnchor="middle"
        >
          {lcd}
        </text>
        <rect x="80" y="128" width="86" height="3.2" rx="1.6" fill={lcdC} opacity="0.34" />
        <rect x="80" y="133" width="46" height="2.6" rx="1.3" fill={lcdC} opacity="0.22" />

        {/* LED */}
        <circle cx="214" cy="112" r="5.6" fill={online ? C.ok : "#8A5A5A"} />
        {online && <circle cx="214" cy="112" r="11" fill={C.ok} opacity={0.2 * glow} />}
        <circle cx="212.2" cy="110.2" r="1.7" fill="#ffffff" opacity="0.6" />

        {/* buton */}
        <circle cx="74" cy="147" r="8.4" fill={dark ? "#37453F" : "#A5BAB5"} stroke={edge} strokeWidth="1" />
        <circle cx="74" cy="146" r="5.2" fill={dark ? "#51635C" : "#C2D2CE"} />
        <circle cx="72.4" cy="144.6" r="1.8" fill="#ffffff" opacity="0.45" />

        {/* buzzer delikleri */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle key={i} cx={104 + i * 10.5} cy={147} r="2.2" fill={edge} opacity="0.6" />
        ))}

        {/* marka */}
        <text
          x="216"
          y="150"
          fill={dark ? "rgba(255,255,255,0.42)" : edge}
          fontFamily="'IBM Plex Mono', monospace"
          fontSize="6.8"
          letterSpacing="1.2"
          textAnchor="middle"
          opacity="0.95"
        >
          MEDIBOT
        </text>

        {/* üst yüzeydeki havalandırma çizgileri */}
        {[0, 1, 2].map((i) => (
          <line
            key={i}
            x1={150 + i * 26}
            y1="61"
            x2={158 + i * 26}
            y2="61"
            stroke="rgba(0,0,0,0.22)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        ))}
      </svg>
    </div>
  );
};
