"use client";
import { useEffect, useState } from "react";

const WORDS = ["Talk", "to", "your", "Wallet"];

export default function Headline({ collapsed = false }: { collapsed?: boolean }) {
  const [startIdx, setStartIdx] = useState(2); // starts on "your Wallet"

  useEffect(() => {
    const id = window.setInterval(() => {
      setStartIdx((i) => (i + 1) % WORDS.length);
    }, 1400);
    return () => window.clearInterval(id);
  }, []);

  const isActive = (idx: number) =>
    idx === startIdx || idx === (startIdx + 1) % WORDS.length;

  if (collapsed) {
    return (
      <h1 className="text-center text-base font-bold tracking-tight text-ink opacity-85 transition-all duration-500 sm:text-lg">
        Talk to your Wallet
      </h1>
    );
  }

  return (
    <h1 className="text-center text-[clamp(28px,3.2vw,44px)] font-bold leading-[1.18] tracking-tight transition-all duration-500">
      <span className="block">
        {WORDS.map((word, i) => (
          <span
            key={word}
            className={`transition-opacity duration-500 ${
              isActive(i) ? "text-ink opacity-100" : "text-ink opacity-[0.18]"
            }`}
          >
            {word}
            {i < WORDS.length - 1 ? " " : ""}
          </span>
        ))}
      </span>
    </h1>
  );
}
