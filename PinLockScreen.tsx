import React, { useEffect, useState } from "react";
import { Delete, Lock, ShieldCheck } from "lucide-react";

interface PinLockScreenProps {
  expectedPin: string;
  channelName: string;
  onUnlock: () => void;
}

const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  expectedPin,
  channelName,
  onUnlock,
}) => {
  const [digits, setDigits] = useState("");
  const [error, setError] = useState("");
  const [shaking, setShaking] = useState(false);

  const attemptPin = (nextDigits: string) => {
    if (nextDigits.length < 4) return;
    if (nextDigits === expectedPin) {
      setError("");
      onUnlock();
    } else {
      setError("गलत पिन। डिफ़ॉल्ट स्टूडियो पिन 1234 है।");
      setShaking(true);
      setTimeout(() => {
        setShaking(false);
        setDigits("");
      }, 420);
    }
  };

  const handleDigit = (d: string) => {
    if (digits.length >= 4) return;
    setError("");
    const next = digits + d;
    setDigits(next);
    if (next.length === 4) {
      setTimeout(() => attemptPin(next), 120);
    }
  };

  const handleBackspace = () => {
    setError("");
    setDigits((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") {
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F5F7] flex flex-col lg:flex-row">
      {/* बायाँ ब्रांड शोकेस कॉलम */}
      <div className="relative hidden lg:flex lg:w-1/2 flex-col justify-between p-12 border-r border-white/[0.08] overflow-hidden bg-[#0F1218]">
        <img
          src="/src/assets/images/backdrop_creator_desk_1797391926718.jpg"
          alt="CreatorBot डार्क स्टूडियो डेस्क"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11] via-[#0B0D11]/70 to-[#0B0D11]/55" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#EF4444] flex items-center justify-center text-white font-display font-bold text-lg">
            C
          </div>
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            CreatorBot Studio
          </span>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <p className="text-xs font-mono text-[#94A3B8] tracking-wide">
            प्राइवेट क्रिएटर वर्कस्पेस · वॉइस और वीडियो प्रोडक्शन
          </p>
          <h1 className="font-display text-4xl xl:text-5xl font-semibold leading-[1.18] text-white">
            एक ही स्टूडियो से रोज़ाना YouTube Shorts तैयार करें।
          </h1>
          <p className="text-[15px] leading-relaxed text-[#CBD5E1]">
            अपने हिंदी बोलने वाले AI असिस्टेंट से आमने-सामने बात करें, वायरल टाइटल और स्क्रिप्ट बनाएँ, ब्राउज़र में बिना वॉटरमार्क के मोशन वीडियो एक्सपोर्ट करें और हाई-कंट्रास्ट थंबनेल डिज़ाइन करें।
          </p>
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#94A3B8]">
            <span>वॉइस असिस्टेंट</span>
            <span aria-hidden="true">·</span>
            <span>वायरल स्क्रिप्ट जनरेटर</span>
            <span aria-hidden="true">·</span>
            <span>मोशन वीडियो एक्सपोर्टर</span>
            <span aria-hidden="true">·</span>
            <span>थंबनेल स्टूडियो</span>
          </div>
        </div>

        <div className="relative z-10 text-xs text-[#64748B]">
          सुरक्षित लोकल वर्कस्पेस · {channelName}
        </div>
      </div>

      {/* दायाँ पिन लॉक कॉलम */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[380px] space-y-8">
          <div className="space-y-2 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#13161C] border border-white/[0.08] flex items-center justify-center text-[#EF4444]">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-white pt-2">
              CreatorBot Studio खोलें
            </h2>
            <p className="text-sm text-[#94A3B8]">
              जारी रखने के लिए अपना 4-अंकों का पिन डालें।
            </p>
          </div>

          {/* पिन डॉट्स */}
          <div
            className={`flex items-center justify-center gap-4 transition-transform duration-150 ${
              shaking ? "translate-x-2" : ""
            }`}
            aria-label="पिन प्रगति"
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <div
                  key={idx}
                  className={`w-12 h-14 rounded-lg border flex items-center justify-center font-mono text-xl tabular-nums transition-colors duration-150 ${
                    filled
                      ? "bg-[#191D26] border-[#EF4444] text-white"
                      : "bg-[#13161C] border-white/[0.08] text-[#475569]"
                  }`}
                >
                  {filled ? "•" : ""}
                </div>
              );
            })}
          </div>

          <div className="min-h-[20px] text-center">
            {error ? (
              <p className="text-xs text-[#F87171]" role="alert">
                {error}
              </p>
            ) : (
              <p className="text-xs font-mono text-[#64748B] tabular-nums">
                डिफ़ॉल्ट पिन: 1234 · सेटिंग्स में बदला जा सकता है
              </p>
            )}
          </div>

          {/* नंबर कीपैड */}
          <div className="grid grid-cols-3 gap-3">
            {KEYPAD.map((key, idx) => {
              if (key === "") {
                return <div key={idx} aria-hidden="true" />;
              }
              if (key === "back") {
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={handleBackspace}
                    aria-label="अंक हटाएँ"
                    className="h-14 rounded-lg bg-[#13161C] border border-white/[0.08] text-[#94A3B8] hover:text-white hover:bg-[#191D26] active:scale-[0.98] transition-all flex items-center justify-center cursor-pointer"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                );
              }
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleDigit(key)}
                  className="h-14 rounded-lg bg-[#13161C] border border-white/[0.08] text-white font-mono text-lg font-medium tabular-nums hover:bg-[#191D26] hover:border-white/[0.16] active:scale-[0.98] transition-all cursor-pointer"
                >
                  {key}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-center gap-2 text-xs text-[#64748B]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>आपकी सभी सेटिंग्स और प्रोजेक्ट्स आपके ब्राउज़र में सुरक्षित रहते हैं</span>
          </div>
        </div>
      </div>
    </div>
  );
};
