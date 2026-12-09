"use client";

import { useEffect, useRef, useState } from "react";
import { formatINR } from "@/lib/money";

/** A number that counts smoothly to its new value. format "inr" takes paise. */
export function AnimatedNumber({ value, format = "inr", duration = 700 }: { value: number; format?: "inr" | "int"; duration?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const first = useRef(true);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Count up from zero the first time the page shows.
    const start = first.current ? 0 : from.current;
    first.current = false;
    if (reduce || start === value) {
      from.current = value;
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(start + (value - start) * eased);
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, duration]);

  // Money animates in whole rupees and lands on the exact value.
  const text = format === "inr" ? formatINR(shown === value ? value : Math.round(shown / 100) * 100) : shown.toLocaleString("en-IN");
  return <span className="num">{text}</span>;
}
