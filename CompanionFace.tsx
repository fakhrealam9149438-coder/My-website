import React, { useEffect, useState } from "react";
import { CompanionMood } from "../types/studio";

interface CompanionFaceProps {
  mood: CompanionMood;
  isSpeaking: boolean;
  isListening: boolean;
  isThinking: boolean;
  speechLevel: number; // 0 to 1
}

export const CompanionFace: React.FC<CompanionFaceProps> = ({
  mood,
  isSpeaking,
  isListening,
  isThinking,
  speechLevel,
}) => {
  const [blinking, setBlinking] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [wavePhase, setWavePhase] = useState(0);

  // Natural irregular blinking timer
  useEffect(() => {
    let blinkTimeout: number;
    let resetTimeout: number;

    const scheduleBlink = () => {
      const delay = 2200 + Math.random() * 3400;
      blinkTimeout = window.setTimeout(() => {
        setBlinking(true);
        resetTimeout = window.setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };

    scheduleBlink();
    return () => {
      window.clearTimeout(blinkTimeout);
      window.clearTimeout(resetTimeout);
    };
  }, []);

  // Subtle idle gaze micro-movements
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (isThinking) {
        setGaze({ x: 5, y: -4 });
      } else if (isListening) {
        setGaze({ x: 0, y: 1 });
      } else {
        setGaze({
          x: Math.round((Math.random() - 0.5) * 6),
          y: Math.round((Math.random() - 0.5) * 4),
        });
      }
    }, 1800);
    return () => window.clearInterval(interval);
  }, [isThinking, isListening]);

  // Smooth mouth/waveform phase loop while speaking or listening
  useEffect(() => {
    if (!isSpeaking && !isListening) return;
    let frameId = 0;
    const tick = () => {
      setWavePhase((p) => (p + 0.24) % (Math.PI * 20));
      frameId = window.requestAnimationFrame(tick);
    };
    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [isSpeaking, isListening]);

  const activeAccent = isListening
    ? "#EF4444"
    : isSpeaking
    ? "#F8FAFC"
    : isThinking
    ? "#F59E0B"
    : mood === "happy" || mood === "excited"
    ? "#38BDF8"
    : "#E2E8F0";

  const mouthOpen = isSpeaking
    ? Math.max(8, Math.min(34, 10 + Math.abs(Math.sin(wavePhase)) * 22 * Math.max(0.5, speechLevel)))
    : isListening
    ? 6 + Math.abs(Math.sin(wavePhase * 0.7)) * 6
    : mood === "happy" || mood === "excited"
    ? 7
    : 3;

  const browOffsetLeft =
    mood === "excited" || mood === "happy"
      ? -4
      : isThinking
      ? -5
      : isListening
      ? -2
      : 0;
  const browOffsetRight =
    mood === "excited" || mood === "happy"
      ? -4
      : isThinking
      ? 2
      : isListening
      ? -2
      : 0;

  const eyeHeight = blinking ? 2.5 : mood === "happy" ? 15 : 18;

  const eqBars = [-3, -2, -1, 0, 1, 2, 3].map((idx) => {
    const centerWeight = 1 - Math.abs(idx) * 0.19;
    if (isSpeaking) {
      const h = 6 + Math.abs(Math.sin(wavePhase + idx * 0.85)) * 28 * centerWeight;
      return Math.max(4, h);
    }
    if (isListening) {
      const h = 5 + Math.abs(Math.sin(wavePhase * 0.8 + idx * 0.65)) * 16 * centerWeight;
      return Math.max(4, h);
    }
    return 4;
  });

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Studio Companion Chassis */}
      <svg
        viewBox="0 0 320 260"
        className="w-full max-w-[320px] h-auto"
        role="img"
        aria-label={`CreatorBot एनिमेटेड स्टूडियो असिस्टेंट चेहरा (${
          isSpeaking ? "बोल रहा है" : isListening ? "सुन रहा है" : isThinking ? "सोच रहा है" : "तैयार है"
        })`}
      >
        <defs>
          <linearGradient id="chassisGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#232834" />
            <stop offset="100%" stopColor="#13161E" />
          </linearGradient>
          <linearGradient id="visorGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#090B0F" />
            <stop offset="100%" stopColor="#11151E" />
          </linearGradient>
          <radialGradient id="screenGlow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={activeAccent} stopOpacity="0.16" />
            <stop offset="100%" stopColor="#090B0F" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Top Broadcast Mic Antenna / Signal Bar */}
        <rect x="148" y="8" width="24" height="10" rx="4" fill="#1E232E" stroke="#333B4D" strokeWidth="1" />
        <rect
          x="154"
          y="11"
          width="12"
          height="4"
          rx="2"
          fill={isListening || isSpeaking ? "#EF4444" : "#475569"}
        />

        {/* Side Studio Headphones / Ear Cups */}
        <rect x="20" y="92" width="16" height="68" rx="6" fill="#1B202A" stroke="#2F3646" strokeWidth="1.5" />
        <rect x="284" y="92" width="16" height="68" rx="6" fill="#1B202A" stroke="#2F3646" strokeWidth="1.5" />
        <rect
          x="24"
          y="112"
          width="5"
          height="28"
          rx="2"
          fill={isListening ? "#EF4444" : isSpeaking ? "#F8FAFC" : "#334155"}
        />
        <rect
          x="291"
          y="112"
          width="5"
          height="28"
          rx="2"
          fill={isListening ? "#EF4444" : isSpeaking ? "#F8FAFC" : "#334155"}
        />

        {/* Main Head Housing */}
        <rect
          x="36"
          y="22"
          width="248"
          height="208"
          rx="36"
          fill="url(#chassisGrad)"
          stroke="#313847"
          strokeWidth="2"
        />

        {/* Recessed OLED Face Visor */}
        <rect
          x="54"
          y="42"
          width="212"
          height="168"
          rx="24"
          fill="url(#visorGrad)"
          stroke="#252B38"
          strokeWidth="1.5"
        />
        <rect x="54" y="42" width="212" height="168" rx="24" fill="url(#screenGlow)" />

        {/* Subtle Scanline Grid Texture inside Visor */}
        <line x1="68" y1="74" x2="252" y2="74" stroke="#ffffff" strokeOpacity="0.03" strokeWidth="1" />
        <line x1="68" y1="126" x2="252" y2="126" stroke="#ffffff" strokeOpacity="0.03" strokeWidth="1" />
        <line x1="68" y1="178" x2="252" y2="178" stroke="#ffffff" strokeOpacity="0.03" strokeWidth="1" />

        {/* Eyebrows */}
        <line
          x1="92"
          y1={84 + browOffsetLeft}
          x2="130"
          y2={84 + browOffsetLeft + (isThinking ? 2 : 0)}
          stroke="#94A3B8"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <line
          x1="190"
          y1={84 + browOffsetRight + (isThinking ? 2 : 0)}
          x2="228"
          y2={84 + browOffsetRight}
          stroke="#94A3B8"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Left Eye */}
        <g transform={`translate(${111 + gaze.x}, ${112 + gaze.y})`}>
          <rect
            x="-19"
            y={-eyeHeight}
            width="38"
            height={eyeHeight * 2}
            rx={blinking ? 2 : 12}
            fill={activeAccent}
          />
          {!blinking && (
            <circle cx="-6" cy="-5" r="4" fill="#0B0D11" fillOpacity="0.35" />
          )}
        </g>

        {/* Right Eye */}
        <g transform={`translate(${209 + gaze.x}, ${112 + gaze.y})`}>
          <rect
            x="-19"
            y={-eyeHeight}
            width="38"
            height={eyeHeight * 2}
            rx={blinking ? 2 : 12}
            fill={activeAccent}
          />
          {!blinking && (
            <circle cx="-6" cy="-5" r="4" fill="#0B0D11" fillOpacity="0.35" />
          )}
        </g>

        {/* Articulated Mouth + Live Audio Equalizer */}
        <g transform="translate(160, 168)">
          {isSpeaking ? (
            <>
              {/* Animated Speaking Mouth Opening */}
              <rect
                x="-46"
                y={-mouthOpen / 2}
                width="92"
                height={mouthOpen}
                rx={Math.min(14, mouthOpen / 2)}
                fill="#191E2A"
                stroke={activeAccent}
                strokeWidth="2.5"
              />
              {/* Inner Equalizer Bars */}
              {eqBars.map((barH, i) => {
                const clamped = Math.min(barH, Math.max(4, mouthOpen - 6));
                return (
                  <rect
                    key={i}
                    x={-30 + i * 10 - 2}
                    y={-clamped / 2}
                    width="4"
                    height={clamped}
                    rx="2"
                    fill="#EF4444"
                  />
                );
              })}
            </>
          ) : isListening ? (
            /* Listening Equalizer Wave */
            eqBars.map((barH, i) => (
              <rect
                key={i}
                x={-36 + i * 12 - 2.5}
                y={-barH / 2}
                width="5"
                height={barH}
                rx="2.5"
                fill="#EF4444"
              />
            ))
          ) : isThinking ? (
            /* Thinking 3-node cadence */
            <>
              <circle cx="-18" cy="0" r="4.5" fill="#F59E0B" />
              <circle cx="0" cy="0" r="4.5" fill="#F59E0B" opacity="0.65" />
              <circle cx="18" cy="0" r="4.5" fill="#F59E0B" opacity="0.35" />
            </>
          ) : mood === "happy" || mood === "excited" ? (
            /* Friendly Smile Curve */
            <path
              d="M -32 -4 Q 0 18 32 -4"
              fill="none"
              stroke={activeAccent}
              strokeWidth="4"
              strokeLinecap="round"
            />
          ) : (
            /* Calm Studio Rest Line */
            <path
              d="M -26 0 Q 0 7 26 0"
              fill="none"
              stroke="#94A3B8"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Chin Mount Stand */}
        <path d="M 134 230 L 186 230 L 196 250 L 124 250 Z" fill="#181C25" stroke="#2D3443" strokeWidth="1.5" />
      </svg>
    </div>
  );
};
