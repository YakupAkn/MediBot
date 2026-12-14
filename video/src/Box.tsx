import React from "react";
import { C } from "./Phone";

/**
 * MediBot kutusunun kodla çizilmiş 3/4 perspektif hâli.
 * Fiziksel cihaz: 3D baskı gövde, 16x2 LCD, yeşil LED, buzzer delikleri, buton.
 */
export const Box: React.FC<{
  width: number;
  online?: boolean;
  lcd?: string;
  glow?: number;
  rotate?: number;
  tilt?: number;
}> = ({ width, online = true, lcd = "09:00", glow = 1, rotate = 0, tilt = 0 }) => {
  const h = width * 0.625;
  const body = "#E4ECEA";
  const bodyDark = "#B7C8C4";
  const bodyTop = "#F4F9F8";
  const edge = "rgba(9,45,41,0.30)";
  const screenC = online ? "#08302B" : "#1A2327";
  const lcdC = online ? "#3FF0C4" : "#5A6B70";

  return (
    <div
      style={{
        width,
        height: h,
        position: "relative",
        transform: `perspective(${width * 2.4}px) rotateY(${rotate}deg) rotateX(${tilt}deg)`,
        transformStyle: "preserve-3d",
      }}
    >
      {/* ekran ışıması */}
      {online && (
        <div
          style={{
            position: "absolute",
            left: "14%",
            top: "26%",
            width: "46%",
            height: "42%",
            background: `radial-gradient(circle, ${lcdC} 0%, transparent 68%)`,
            opacity: 0.35 * glow,
            filter: `blur(${width * 0.045}px)`,
            pointerEvents: "none",
          }}
        />
      )}
      <svg
        width={width}
        height={h}
        viewBox="0 0 320 200"
        style={{ position: "relative", overflow: "visible" }}
      >
        <defs>
          <linearGradient id="bFront" x1="0" y1="0" x2="0.25" y2="1">
            <stop offset="0%" stopColor="#F2F8F6" />
            <stop offset="38%" stopColor={body} />
            <stop offset="100%" stopColor={bodyDark} />
          </linearGradient>
          <linearGradient id="bTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor={bodyTop} />
          </linearGradient>
          <linearGradient id="bSide" x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0%" stopColor={bodyDark} />
            <stop offset="100%" stopColor="#96ABA7" />
          </linearGradient>
          <radialGradient id="bShadow">
            <stop offset="0%" stopColor="rgba(6,30,27,0.34)" />
            <stop offset="70%" stopColor="rgba(6,30,27,0.10)" />
            <stop offset="100%" stopColor="rgba(6,30,27,0)" />
          </radialGradient>
          <linearGradient id="bScreen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={online ? "#0A3B34" : "#202A2E"} />
            <stop offset="100%" stopColor={screenC} />
          </linearGradient>
        </defs>

        {/* yer gölgesi */}
        <ellipse cx="168" cy="180" rx="132" ry="19" fill="url(#bShadow)" />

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
          fill="rgba(9,45,41,0.10)"
          stroke="rgba(9,45,41,0.16)"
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
        {/* kapak birleşim çizgisi */}
        <line x1="40" y1="88" x2="248" y2="88" stroke={edge} strokeWidth="0.9" opacity="0.55" />
        <line x1="40" y1="90.5" x2="248" y2="90.5" stroke="#ffffff" strokeWidth="1.1" opacity="0.55" />

        {/* LCD çerçeve */}
        <rect x="60" y="99" width="124" height="38" rx="4.5" fill="#0A1513" opacity="0.9" />
        <rect x="63" y="102" width="118" height="32" rx="3" fill="url(#bScreen)" />
        {/* LCD içerik */}
        <text
          x="71"
          y="124"
          fill={lcdC}
          fontFamily="'IBM Plex Mono', monospace"
          fontSize="15.5"
          fontWeight="700"
          letterSpacing="1.4"
        >
          {lcd}
        </text>
        <rect x="134" y="111" width="32" height="4" rx="2" fill={lcdC} opacity="0.5" />
        <rect x="134" y="119" width="18" height="3.4" rx="1.7" fill={lcdC} opacity="0.34" />

        {/* LED */}
        <circle cx="210" cy="112" r="5.6" fill={online ? C.ok : "#8A5A5A"} />
        {online && <circle cx="210" cy="112" r="10" fill={C.ok} opacity={0.22 * glow} />}
        <circle cx="208.2" cy="110.2" r="1.6" fill="#ffffff" opacity="0.5" />

        {/* buton */}
        <circle cx="74" cy="147" r="8.4" fill="#A5BAB5" stroke={edge} strokeWidth="1" />
        <circle cx="74" cy="146" r="5.2" fill="#C2D2CE" />
        <circle cx="72.4" cy="144.6" r="1.8" fill="#ffffff" opacity="0.5" />

        {/* buzzer delikleri */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle key={i} cx={104 + i * 10.5} cy={147} r="2.2" fill={edge} opacity="0.55" />
        ))}

        {/* marka */}
        <text
          x="216"
          y="150"
          fill={edge}
          fontFamily="'IBM Plex Mono', monospace"
          fontSize="6.6"
          letterSpacing="1.2"
          textAnchor="middle"
          opacity="0.9"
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
            stroke="rgba(9,45,41,0.2)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        ))}
      </svg>
    </div>
  );
};
