"use client";

import { createContext, useContext, useMemo, type CSSProperties } from "react";
import { WORD_MS } from "@/lib/demo/player";

/**
 * The demo's clock: how far into the current moment we are (t, ms at 1×), and whether motion is
 * reduced. Everything on screen is worked out from t, so pausing freezes it all and seeking lands
 * mid-moment.
 */
export const Clock = createContext({ t: 0, reduced: false });

/** The moment's time, or Infinity (everything shown) when motion is reduced. */
export function useNow() {
  const { t, reduced } = useContext(Clock);
  return reduced ? Infinity : t;
}

/** Text that streams in word by word from `at` ms. Words hold their place, so lines never reflow. */
export function Stream({ text, at = 0 }: { text: string; at?: number }) {
  const now = useNow();
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const n = now < at ? 0 : Math.min(words.length, Math.floor((now - at) / WORD_MS) + 1);
  return (
    <>
      {words.map((w, k) => (
        <span key={k} className="transition-opacity duration-300 motion-reduce:transition-none" style={{ opacity: k < n ? 1 : 0 }}>
          {w}
          {k < words.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
}

/** A box that appears from `at` ms, and stays put while paused. */
export function reveal(now: number, at: number): CSSProperties {
  const on = now >= at;
  return { opacity: on ? 1 : 0, transform: on ? "none" : "translateY(8px) scale(.97)", transition: "opacity 350ms ease-out, transform 350ms ease-out" };
}
